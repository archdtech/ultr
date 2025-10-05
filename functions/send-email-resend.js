const { Resend } = require('resend');

// Initialize Resend with API key from environment
const resend = new Resend(process.env.RESEND_API_KEY);

exports.handler = async (event, context) => {
  // Define headers for CORS and response format
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Origin, X-Requested-With',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Credentials': 'true'
  };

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

  console.log('Received email request using Resend');
  
  try {
    // Parse the request body
    let data;
    try {
      data = JSON.parse(event.body);
      console.log('Received data:', { ...data, email: data.email ? '[redacted]' : 'missing' });
    } catch (error) {
      console.error('Error parsing request body:', error);
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          message: 'Invalid JSON in request body',
          success: false
        })
      };
    }
    
    // Validate request body
    if (!data || !data.formType || !data.email) {
      console.error('Invalid request body - missing required fields:', data);
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ 
          message: 'Invalid request. Missing required fields: formType and email.',
          success: false
        })
      };
    }

    // Check if Resend API key is available
    if (!process.env.RESEND_API_KEY) {
      console.error('RESEND_API_KEY environment variable not set');
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          message: 'Server configuration error. Email service not configured.',
          success: false
        })
      };
    }

    // Determine recipient email based on form type
    let toEmail;
    if (data.formType === 'Founder Application') {
      toEmail = 'info@ultiro.se'; // For founder applications
    } else if (data.formType === 'Partner Application') {
      toEmail = 'info@ultiro.se'; // For partner applications  
    } else if (data.formType === 'Career Application') {
      toEmail = 'info@ultiro.se'; // For career applications
    } else {
      toEmail = 'info@ultiro.se'; // Default to general info email
    }
    
    console.log(`Sending ${data.formType} to ${toEmail}`);
    
    // Prepare email subject
    const emailSubject = `New ${data.formType} from ${data.name || data.email}`;
    
    // Build HTML email body
    let emailBodyHtml = `
      <h2>New ${data.formType}</h2>
      <p><strong>From:</strong> ${data.name || 'Not provided'} (${data.email})</p>
    `;
    
    // Prepare attachments array
    const attachments = [];
    
    // Add all other fields from the form data
    for (const [key, value] of Object.entries(data)) {
      // Skip certain fields that we've already used or don't need in the email body
      if (['formType', 'emailConfigType', 'resumeFile', 'resumeFileName', 'resumeFileType'].includes(key)) continue;
      
      // Format the key for display
      const formattedKey = key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1');
      
      // Add the field to the email body
      emailBodyHtml += `<p><strong>${formattedKey}:</strong> ${value || 'Not provided'}</p>`;
    }
    
    // Handle resume file attachment if present
    if (data.resumeFile && data.resumeFileName) {
      try {
        // Remove the data URL prefix if present (data:application/pdf;base64,)
        const base64Data = data.resumeFile.includes(',') ? data.resumeFile.split(',')[1] : data.resumeFile;
        
        attachments.push({
          filename: data.resumeFileName,
          content: base64Data,
          type: data.resumeFileType || 'application/pdf',
          disposition: 'attachment'
        });
        
        emailBodyHtml += `<p><strong>Resume:</strong> ${data.resumeFileName} (attached)</p>`;
        console.log(`Resume attachment prepared: ${data.resumeFileName}`);
      } catch (error) {
        console.error('Error processing resume attachment:', error);
        emailBodyHtml += `<p><strong>Resume:</strong> ${data.resumeFileName} (failed to attach - ${error.message})</p>`;
      }
    }
    
    try {
      // Prepare email data
      const emailPayload = {
        from: 'Ultiro Forms <onboarding@resend.dev>', // Using Resend's domain for now
        to: [toEmail],
        subject: emailSubject,
        html: emailBodyHtml,
      };
      
      // Add attachments if any
      if (attachments.length > 0) {
        emailPayload.attachments = attachments;
        console.log(`Sending email with ${attachments.length} attachment(s)`);
      }
      
      // Send email using Resend
      const emailData = await resend.emails.send(emailPayload);
      
      console.log('Email sent successfully via Resend:', emailData.id);
      
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ 
          message: 'Email sent successfully!',
          success: true,
          emailId: emailData.id
        })
      };
      
    } catch (error) {
      console.error('Error sending email via Resend:', error);
      
      // Handle specific Resend errors
      if (error.message?.includes('API key')) {
        return {
          statusCode: 500,
          headers,
          body: JSON.stringify({ 
            message: 'Email service authentication failed. Please check configuration.',
            success: false,
            code: 'AUTH_ERROR'
          })
        };
      } else if (error.message?.includes('rate limit')) {
        return {
          statusCode: 429,
          headers,
          body: JSON.stringify({ 
            message: 'Email service rate limit exceeded. Please try again later.',
            success: false,
            code: 'RATE_LIMIT'
          })
        };
      }
      
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          message: 'Failed to send email. Please try again later.',
          success: false,
          details: error.message || 'Unknown error'
        })
      };
    }
  } catch (error) {
    console.error('Error processing request:', error);
    
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        message: 'Failed to process request.',
        success: false,
        details: error.message || 'Unknown error'
      })
    };
  }
};