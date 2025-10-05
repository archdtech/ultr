import express from 'express';
import path from 'path';
import cors from 'cors';
import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

// Configure dotenv
dotenv.config();

// Initialize Resend with API key
const resend = new Resend(process.env.RESEND_API_KEY);

// ES modules fix for __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 3000;

// Environment-based CORS setup for security
const allowedOrigins = process.env.NODE_ENV === 'production' 
  ? ['https://ultiro.se', 'https://www.ultiro.se']
  : true;

const corsOptions = {
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: process.env.NODE_ENV === 'production'
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// JSON body parsing with error handling
app.use(express.json({ 
  verify: (req, res, buf) => {
    try {
      JSON.parse(buf);
    } catch (e) {
      console.error('Invalid JSON received:', e.message);
      res.status(400).send({ error: 'Invalid JSON payload' });
      throw new Error('Invalid JSON');
    }
  }
}));

// Serve static files from the dist directory
app.use(express.static(path.join(__dirname, 'dist')));

// Simple home route to verify server is running
app.get('/api', (req, res) => {
  res.send('Ultiro Email API is running');
});

// Test endpoint - only available in development
app.get('/api/test', (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ message: 'Not found' });
  }
  res.json({ 
    message: 'Test endpoint working',
    status: 'ok'
  });
});

// Debug endpoint - only available in development
app.get('/api/debug', (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ message: 'Not found' });
  }
  
  const envVars = {
    RESEND_API_KEY: process.env.RESEND_API_KEY ? '✓ Set' : '✗ Missing',
    NODE_ENV: process.env.NODE_ENV || 'development',
    PORT: process.env.PORT || '3000 (default)'
  };
  
  res.json({
    timestamp: new Date().toISOString(),
    environment: envVars,
    server: {
      nodeVersion: process.version,
      uptime: Math.floor(process.uptime()) + ' seconds'
    }
  });
});

// Email sending endpoint (legacy - use /api/send-email-resend instead)
app.post('/api/send-email', async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({ message: 'Empty request body' });
    }
    
    const data = req.body;
    
    if (typeof data !== 'object' || data === null) {
      return res.status(400).json({ message: 'Invalid request data format' });
    }
    
    const { formType, emailConfigType, ...formData } = data;

    if (!formType || !formData.email) {
      return res.status(400).json({ message: 'Missing formType or email in request body' });
    }

    let authUser, authPass, toEmail;
    const configType = emailConfigType || 'general';
    
    console.log(`Processing ${formType} submission`);
    
    switch (configType) {
      case 'founder_group':
        // Use general credentials since we know they work
        authUser = process.env.EMAIL_USER_GENERAL;
        authPass = process.env.EMAIL_PASS_GENERAL;
        toEmail = 'info@ultiro.se';
        break;
      case 'careers':
        authUser = process.env.EMAIL_USER_CAREERS;
        authPass = process.env.EMAIL_PASS_CAREERS;
        toEmail = process.env.EMAIL_TO_CAREERS;
        break;
      case 'info':
        authUser = process.env.EMAIL_USER_INFO;
        authPass = process.env.EMAIL_PASS_INFO;
        toEmail = process.env.EMAIL_TO_INFO;
        break;
      case 'general':
      default:
        authUser = process.env.EMAIL_USER_GENERAL;
        authPass = process.env.EMAIL_PASS_GENERAL;
        toEmail = process.env.EMAIL_TO_GENERAL;
        break;
    }

    if (!authUser || !authPass || !toEmail) {
      console.error('Email configuration error: Missing environment variables for config type:', configType);
      return res.status(500).json({ message: 'Server email configuration error.' });
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: authUser,
        pass: authPass,
      }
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

    // Support for multiple recipients
    const recipients = toEmail.includes(',') ? toEmail.split(',').map(email => email.trim()) : toEmail;
    
    // Always CC the main account to ensure we receive a copy
    const mailOptions = {
      from: `"Ultiro Forms" <${authUser}>`, // Sender address
      to: recipients, // List of receivers (can be a single email or array of emails)
      cc: process.env.EMAIL_TO_GENERAL, // Always CC the general email to ensure delivery
      subject: emailSubject,
      html: emailBodyHtml,
    };
    
    const info = await transporter.sendMail(mailOptions);
    console.log(`Email sent successfully: ${formType}`);
    
    return res.status(200).json({ 
      message: 'Email sent successfully!',
      messageId: info.messageId
    });

  } catch (error) {
    console.error('Email sending failed:', error.code || 'UNKNOWN');
    
    let errorMessage = 'Failed to send email.';
    if (error.responseCode === 535) {
        errorMessage = 'Email server authentication failed.';
    } else if (error.code === 'EENVELOPE') {
        errorMessage = 'Invalid email address format.';
    } else if (error.message) {
        errorMessage = 'Failed to send email. Please try again.';
    }

    return res.status(500).json({ message: errorMessage });
  }
});

// Resend email sending endpoint
app.post('/api/send-email-resend', async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({ message: 'Empty request body', success: false });
    }
    
    const data = req.body;
    
    // Validate required fields
    if (!data.formType || !data.email) {
      return res.status(400).json({ 
        message: 'Missing required fields: formType and email.',
        success: false
      });
    }

    // Check if Resend API key is available
    if (!process.env.RESEND_API_KEY) {
      console.error('RESEND_API_KEY environment variable not set');
      return res.status(500).json({
        message: 'Server configuration error. Email service not configured.',
        success: false
      });
    }

    // Determine recipient email based on form type
    let toEmail;
    if (data.formType === 'Founder Application') {
      toEmail = 'alaa.almallah@ultiro.se'; // TEMPORARY: For testing with unverified domain
    } else if (data.formType === 'Partner Application') {
      toEmail = 'info@ultiro.se';
    } else if (data.formType === 'Career Application') {
      toEmail = 'info@ultiro.se';
    } else {
      toEmail = 'info@ultiro.se';
    }
    
    console.log(`Processing ${data.formType} submission`);
    
    // Prepare email subject
    const emailSubject = `New ${data.formType} from ${data.name || data.email}`;
    
    // Build HTML email body
    let emailBodyHtml = `
      <h2>New ${data.formType}</h2>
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
      // Send email using Resend
      const emailData = await resend.emails.send({
        from: 'Ultiro Forms <onboarding@resend.dev>',
        to: [toEmail],
        subject: emailSubject,
        html: emailBodyHtml,
      });
      
      console.log(`Email sent successfully: ${data.formType}`);
      
      return res.status(200).json({ 
        message: 'Email sent successfully!',
        success: true,
        emailId: emailData.id
      });
      
    } catch (error) {
      console.error('Resend email failed:', error.code || error.name || 'UNKNOWN');
      
      // Handle specific Resend errors without exposing details
      if (error.message?.includes('API key')) {
        return res.status(500).json({ 
          message: 'Email service authentication failed.',
          success: false,
          code: 'AUTH_ERROR'
        });
      } else if (error.message?.includes('rate limit')) {
        return res.status(429).json({ 
          message: 'Email service rate limit exceeded. Please try again later.',
          success: false,
          code: 'RATE_LIMIT'
        });
      }
      
      return res.status(500).json({
        message: 'Failed to send email. Please try again later.',
        success: false
      });
    }
  } catch (error) {
    console.error('Error processing email request');
    
    return res.status(500).json({
      message: 'Failed to process request.',
      success: false
    });
  }
});

// Handle all other routes for client-side routing
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
