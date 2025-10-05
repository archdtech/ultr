const nodemailer = require('nodemailer');

// Load environment variables - try/catch to handle both local dev and Netlify
try {
  require('dotenv').config();
} catch (error) {
  console.log('Error loading dotenv, using Netlify environment variables');
}

exports.handler = async (event, context) => {
  // Define headers once to ensure consistent response format
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Origin, X-Requested-With',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Credentials': 'true'
  };

  // Load environment variables if running locally
  if (!process.env.NETLIFY) {
    require('dotenv').config();
  }
  
  // Log the request for debugging
  console.log('Email request received:', event.httpMethod, event.path);
  console.log('Headers:', JSON.stringify(event.headers));
  
  // Log environment variables (safely - not showing actual values)
  const envVarStatus = {
    EMAIL_USER_GENERAL: process.env.EMAIL_USER_GENERAL ? 'Set' : 'Not set',
    EMAIL_PASS_GENERAL: process.env.EMAIL_PASS_GENERAL ? 'Set' : 'Not set',
    EMAIL_USER_CAREERS: process.env.EMAIL_USER_CAREERS ? 'Set' : 'Not set',
    EMAIL_PASS_CAREERS: process.env.EMAIL_PASS_CAREERS ? 'Set' : 'Not set',
    EMAIL_USER_INFO: process.env.EMAIL_USER_INFO ? 'Set' : 'Not set',
    EMAIL_PASS_INFO: process.env.EMAIL_PASS_INFO ? 'Set' : 'Not set',
    EMAIL_TO_FOUNDER_GROUP: process.env.EMAIL_TO_FOUNDER_GROUP ? 'Set' : 'Not set',
    EMAIL_TO_PARTNER_GROUP: process.env.EMAIL_TO_PARTNER_GROUP ? 'Set' : 'Not set',
    EMAIL_TO_GENERAL: process.env.EMAIL_TO_GENERAL ? 'Set' : 'Not set',
    NODE_ENV: process.env.NODE_ENV || 'Not set',
    NETLIFY: process.env.NETLIFY || 'Not set'
  };
  console.log('Environment variable status:', envVarStatus);

  // Handle preflight OPTIONS request
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ message: 'Preflight call successful' })
    };
  }

  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ message: 'Method not allowed' })
    };
  }

  console.log('Received email request in Netlify function');
  console.log('Event details:', {
    httpMethod: event.httpMethod,
    path: event.path,
    headers: event.headers,
    hasBody: !!event.body
  });
  
  try {
    // Parse the request body
    let data;
    try {
      data = JSON.parse(event.body);
      console.log('Received data:', data);
    } catch (error) {
      console.error('Error processing email request:', error);
      
      // Ensure we have a valid error message
      const errorMessage = error.message || 'Unknown server error';
      
      // Create a safe error object that can be serialized to JSON
      const safeError = {
        message: errorMessage,
        code: error.code || 'SERVER_ERROR',
        name: error.name || 'Error',
        success: false
      };
      
      console.log('Returning error response:', safeError);
      
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify(safeError)
      };
    }
    
    // Validate request body
    if (!data || !data.formType || !data.email) {
      console.error('Invalid request body:', data);
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ message: 'Invalid request. Missing required fields.' })
      };
    }

    // Determine email configuration based on form type or explicit config type
    let configType = data.emailConfigType || 'general';
    if (data.formType === 'Founder Application' && !data.emailConfigType) {
      configType = 'founder_group';
    } else if (data.formType === 'Partner Application' && !data.emailConfigType) {
      configType = 'partner_group';
    }
    
    console.log('Using email config type:', configType);
    
    // Set up email credentials based on config type
    let authUser, authPass, recipients;
    
    if (configType === 'careers') {
      authUser = process.env.EMAIL_USER_CAREERS;
      authPass = process.env.EMAIL_PASS_CAREERS;
      recipients = process.env.EMAIL_TO_CAREERS;
    } else if (configType === 'info') {
      authUser = process.env.EMAIL_USER_INFO;
      authPass = process.env.EMAIL_PASS_INFO;
      recipients = process.env.EMAIL_TO_INFO;
    } else if (configType === 'founder_group') {
      authUser = process.env.EMAIL_USER_GENERAL;
      authPass = process.env.EMAIL_PASS_GENERAL;
      recipients = process.env.EMAIL_TO_FOUNDER_GROUP;
    } else if (configType === 'partner_group') {
      authUser = process.env.EMAIL_USER_GENERAL;
      authPass = process.env.EMAIL_PASS_GENERAL;
      recipients = process.env.EMAIL_TO_PARTNER_GROUP;
    } else {
      // Default to general
      authUser = process.env.EMAIL_USER_GENERAL;
      authPass = process.env.EMAIL_PASS_GENERAL;
      recipients = process.env.EMAIL_TO_GENERAL;
    }
    
    // Log email configuration (without password)
    console.log('Email configuration:', {
      authUser,
      hasPassword: !!authPass,
      passwordLength: authPass ? authPass.length : 0,
      recipients,
      configType
    });
    
    // Check if we have the necessary environment variables
    if (!authUser || !authPass) {
      console.error('Missing email credentials in environment variables');
      console.log('Available environment variables:', Object.keys(process.env).filter(key => 
        key.startsWith('EMAIL_') || key.includes('EMAIL')
      ));
      
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          message: 'Server configuration error. Email credentials not available.',
          code: 'ENV_ERROR',
          details: 'Missing email authentication credentials in environment variables'
        })
      };
    }
    
    if (!recipients) {
      console.error('Missing recipient email address in environment variables');
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          message: 'Server configuration error. Recipient email not configured.',
          code: 'ENV_ERROR',
          details: 'Missing recipient email address in environment variables'
        })
      };
    }
    
    // Prepare email subject and content
    const emailSubject = `New ${data.formType || 'Form Submission'} from ${data.name || data.email}`;
    
    // Build HTML email body
    let emailBodyHtml = `
      <h2>New ${data.formType || 'Form Submission'}</h2>
      <p><strong>From:</strong> ${data.name || 'Not provided'} (${data.email})</p>
    `;
    
    // Add all other fields from the form data
    for (const [key, value] of Object.entries(data)) {
      // Skip certain fields that we've already used or don't need in the email body
      if (['formType', 'emailConfigType'].includes(key)) continue;
      
      // Format the key for display
      const formattedKey = key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1');
      
      // Add the field to the email body
      emailBodyHtml += `<p><strong>${formattedKey}:</strong> ${value || 'Not provided'}</p>`;
    }
    
    try {
      // Create email transporter
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: authUser,
          pass: authPass,
        },
        tls: {
          rejectUnauthorized: false,
        },
      });
      
      // Set up email options
      const mailOptions = {
        from: `"Ultiro Forms" <${authUser}>`,
        to: recipients,
        cc: process.env.EMAIL_TO_GENERAL,
        subject: emailSubject,
        html: emailBodyHtml,
      };
      
      console.log('Sending email with options:', {
        from: mailOptions.from,
        to: mailOptions.to,
        cc: mailOptions.cc,
        subject: mailOptions.subject
      });
      
      // Send the email
      const info = await transporter.sendMail(mailOptions);
      console.log('Email sent successfully:', info.messageId);
      
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ 
          message: 'Email sent successfully!',
          messageId: info.messageId
        })
      };
      
    } catch (error) {
      console.error('Error sending email:', error);
      
      // Log detailed error information
      console.error('Error details:', {
        code: error.code,
        command: error.command,
        responseCode: error.responseCode,
        response: error.response,
        message: error.message,
        stack: error.stack
      });
      
      // More specific error handling based on error type
      if (error.code === 'EAUTH' || (error.message && error.message.includes('Authentication'))) {
        console.error('Authentication error detected. Checking credentials:', {
          user: authUser,
          hasPassword: !!authPass,
          passwordLength: authPass ? authPass.length : 0,
          configType: configType
        });
        return {
          statusCode: 500,
          headers,
          body: JSON.stringify({ 
            message: 'Email server authentication failed. Please check server credentials.',
            details: 'SMTP authentication error with Gmail. Verify app password is correct.',
            code: error.code || 'AUTH_ERROR'
          })
        };
      } else if (error.code === 'ESOCKET') {
        return {
          statusCode: 500,
          headers,
          body: JSON.stringify({ 
            message: 'Network error when connecting to email server.',
            code: 'NETWORK_ERROR',
            details: error.message || 'Socket connection error'
          })
        };
      } else if (error.code === 'EENVELOPE') {
        return {
          statusCode: 500,
          headers,
          body: JSON.stringify({ 
            message: 'Invalid email address format for sender or recipient.',
            code: 'ADDRESS_ERROR',
            details: error.message || 'Invalid email address format'
          })
        };
      }
      
      // Create a safe error object that can be stringified to JSON
      const safeError = {
        message: 'Failed to send email. Please try again later.',
        code: error.code || 'UNKNOWN',
        details: error.message || 'Unknown error'
      };
      
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify(safeError)
      };
    }
  } catch (error) {
    console.error('Error processing request:', error);
    
    // Create a safe error object that can be stringified to JSON
    const safeError = {
      message: 'Failed to process request.',
      code: error.code || 'UNKNOWN',
      details: error.message || 'No additional details available'
    };
    
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify(safeError)
    };
  }
};
