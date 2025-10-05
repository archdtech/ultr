const nodemailer = require('nodemailer');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const data = JSON.parse(event.body);
    const { formType, emailConfigType, ...formData } = data;

    if (!formType || !formData.email) {
      return { statusCode: 400, body: JSON.stringify({ message: 'Missing formType or email in request body' }) };
    }

    let authUser, authPass, toEmail;
    const configType = emailConfigType || 'general'; // Default to 'general'

    // Archive of original configuration
    const originalConfig = {
      careers: {
        user: process.env.EMAIL_USER_CAREERS,
        pass: process.env.EMAIL_PASS_CAREERS,
        to: process.env.EMAIL_TO_CAREERS
      },
      info: {
        user: process.env.EMAIL_USER_INFO,
        pass: process.env.EMAIL_PASS_INFO,
        to: process.env.EMAIL_TO_INFO
      },
      general: {
        user: process.env.EMAIL_USER_GENERAL,
        pass: process.env.EMAIL_PASS_GENERAL,
        to: process.env.EMAIL_TO_GENERAL
      }
    };
    
    // Log the config type for debugging
    console.log(`Email config type: ${configType}`);
    
    switch (configType) {
      case 'founder_group':
        // Use general credentials since we know they work
        authUser = process.env.EMAIL_USER_GENERAL;
        authPass = process.env.EMAIL_PASS_GENERAL;
        // Send to the group email
        toEmail = 'info@ultiro.se'; // Group email at ultiro.se
        console.log(`Using founder_group config: Sending to ${toEmail} using ${authUser}`);
        break;
      case 'careers':
        authUser = originalConfig.careers.user;
        authPass = originalConfig.careers.pass;
        toEmail = originalConfig.careers.to;
        break;
      case 'info':
        authUser = originalConfig.info.user;
        authPass = originalConfig.info.pass;
        toEmail = originalConfig.info.to;
        break;
      case 'general':
      default:
        authUser = originalConfig.general.user;
        authPass = originalConfig.general.pass;
        toEmail = originalConfig.general.to;
        break;
    }

    if (!authUser || !authPass || !toEmail) {
      console.error('Email configuration error: Missing environment variables for config type:', configType);
      return { statusCode: 500, body: JSON.stringify({ message: 'Server email configuration error.' }) };
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: authUser,
        pass: authPass,
      },
      tls: {
        rejectUnauthorized: false, // For local development with self-signed certs
      },
    });

    let emailSubject = `New Submission: ${formType}`;
    if (formData.name) {
      emailSubject += ` - ${formData.name}`;
    } else if (formData.organizationName) {
      emailSubject += ` - ${formData.organizationName}`;
    } else if (formData.email) {
      emailSubject += ` - ${formData.email}`;
    }

    let emailBodyHtml = `<h1>New ${formType} Submission</h1>`;
    emailBodyHtml += `<p><strong>Form Type:</strong> ${formType}</p>`;
    for (const [key, value] of Object.entries(formData)) {
      if (key !== 'formType' && key !== 'emailConfigType') { // Exclude helper fields from body
        const formattedKey = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
        emailBodyHtml += `<p><strong>${formattedKey}:</strong> ${value || 'N/A'}</p>`;
      }
    }

    // Support for multiple recipients (like Google Groups) by splitting comma-separated emails
    const recipients = toEmail.includes(',') ? toEmail.split(',').map(email => email.trim()) : toEmail;
    
    // Always CC the main account to ensure we receive a copy
    const mailOptions = {
      from: `"Ultiro Forms" <${authUser}>`, // Sender address
      to: recipients, // List of receivers (can be a single email or array of emails)
      cc: process.env.EMAIL_TO_GENERAL, // Always CC the general email to ensure delivery
      subject: emailSubject,
      html: emailBodyHtml,
    };
    
    // Log the email options for debugging
    console.log('Mail options:', {
      from: mailOptions.from,
      to: mailOptions.to,
      cc: mailOptions.cc,
      subject: mailOptions.subject
    });

    console.log(`Attempting to send email to: ${typeof mailOptions.to === 'string' ? mailOptions.to : mailOptions.to.join(', ')}`);
    
    const info = await transporter.sendMail(mailOptions);
    console.log(`Email sent successfully: ${info.messageId}`);
    console.log(`Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
    
    return { statusCode: 200, body: JSON.stringify({ 
      message: 'Email sent successfully!',
      details: {
        messageId: info.messageId,
        to: mailOptions.to,
        subject: mailOptions.subject
      }
    }) };

  } catch (error) {
    console.error('Error sending email:', error);
    // Log the error details for backend debugging
    let errorMessage = 'Failed to send email.';
    if (error.message) {
      errorMessage += ` Details: ${error.message}`;
    }
    // More specific error messages based on error codes can be added here if needed
    // e.g., for authentication failures, etc.
    if (error.responseCode === 535) { // SMTP authentication error
        errorMessage = 'Email server authentication failed. Please check server credentials.';
    } else if (error.code === 'EENVELOPE') {
        errorMessage = 'Invalid email address for sender or recipient.';
    }

    return { statusCode: 500, body: JSON.stringify({ message: errorMessage, error: error.toString() }) };
  }
};
