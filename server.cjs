const express = require('express');
const path = require('path');
const cors = require('cors');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Comprehensive CORS setup
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  credentials: true
}));

// Handle OPTIONS requests explicitly
app.options('*', cors());

// Additional CORS headers for maximum compatibility
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  next();
});

// Add raw body parsing for debugging
app.use(express.json({ 
  verify: (req, res, buf) => {
    try {
      JSON.parse(buf);
    } catch (e) {
      console.error('Invalid JSON received:', e.message);
      console.error('Raw body:', buf.toString());
      res.status(400).send({ error: 'Invalid JSON payload', details: e.message });
      throw new Error('Invalid JSON');
    }
  }
}));

// Serve static files from the dist directory
const distPath = path.join(__dirname, 'dist');
console.log('Serving static files from:', distPath);

// Check if dist directory exists
const fs = require('fs');
if (!fs.existsSync(distPath)) {
  console.error('ERROR: dist directory does not exist! Please run npm run build first.');
  console.log('Current directory:', __dirname);
  console.log('Files in current directory:', fs.readdirSync(__dirname));
}

app.use(express.static(distPath));

// Simple home route to verify server is running
app.get('/api', (req, res) => {
  res.send('Ultiro Email API is running');
});

// Test endpoint for debugging
app.get('/api/test', (req, res) => {
  res.json({ 
    message: 'Test endpoint working',
    env: {
      hasUserGeneral: !!process.env.EMAIL_USER_GENERAL,
      hasPassGeneral: !!process.env.EMAIL_PASS_GENERAL,
      hasToGeneral: !!process.env.EMAIL_TO_GENERAL
    }
  });
});

// Comprehensive debug endpoint
app.get('/api/debug', (req, res) => {
  // Check environment variables
  const envVars = {
    EMAIL_USER_GENERAL: process.env.EMAIL_USER_GENERAL ? '✓ Set' : '✗ Missing',
    EMAIL_PASS_GENERAL: process.env.EMAIL_PASS_GENERAL ? '✓ Set' : '✗ Missing',
    EMAIL_TO_GENERAL: process.env.EMAIL_TO_GENERAL ? '✓ Set' : '✗ Missing',
    NODE_ENV: process.env.NODE_ENV || 'Not set',
    PORT: process.env.PORT || '3000 (default)'
  };
  
  // Check if nodemailer is available
  let nodemailerStatus = 'Available';
  try {
    require('nodemailer');
  } catch (e) {
    nodemailerStatus = `Error: ${e.message}`;
  }
  
  res.json({
    timestamp: new Date().toISOString(),
    environment: envVars,
    server: {
      platform: process.platform,
      nodeVersion: process.version,
      uptime: process.uptime() + ' seconds'
    },
    dependencies: {
      nodemailer: nodemailerStatus
    },
    routes: [
      { path: '/api', method: 'GET', description: 'Server status' },
      { path: '/api/test', method: 'GET', description: 'Basic environment test' },
      { path: '/api/debug', method: 'GET', description: 'This debug endpoint' },
      { path: '/api/send-email', method: 'POST', description: 'Email sending endpoint' }
    ]
  });
});

// Email sending endpoint
app.post('/api/send-email', async (req, res) => {
  console.log('Received email request:', req.body);
  
  // Set proper content type for all responses
  res.setHeader('Content-Type', 'application/json');
  
  try {
    // Validate request body
    if (!req.body || !req.body.formType || !req.body.email) {
      console.error('Invalid request body:', req.body);
      return res.status(400).json({ message: 'Invalid request. Missing required fields.' });
    }
    
    const data = req.body;
    
    // Validate that data is an object
    if (typeof data !== 'object' || data === null) {
      console.error('Invalid request data format:', data);
      return res.status(400).json({ message: 'Invalid request data format' });
    }
    
    const { formType, emailConfigType, ...formData } = data;

    if (!formType || !formData.email) {
      return res.status(400).json({ message: 'Missing formType or email in request body' });
    }

    let authUser, authPass, toEmail;
    const configType = emailConfigType || 'general'; // Default to 'general'
    
    console.log(`Email config type: ${configType}`);
    
    switch (configType) {
      case 'founder_group':
        // Use general credentials since we know they work
        authUser = process.env.EMAIL_USER_GENERAL;
        authPass = process.env.EMAIL_PASS_GENERAL;
        // Send to the group email
        toEmail = 'info@ultiro.se'; // Group email at ultiro.se
        console.log(`Using founder_group config: Sending to ${toEmail} using ${authUser}`);
        console.log('Founder group credentials check:', {
          userSet: !!authUser,
          passSet: !!authPass,
          passLength: authPass ? authPass.length : 0,
          toEmailSet: !!toEmail
        });
        break;
      case 'careers':
        // Use careers credentials for authentication
        authUser = process.env.EMAIL_USER_CAREERS;
        authPass = process.env.EMAIL_PASS_CAREERS;
        // Send to the careers email address
        toEmail = 'careers@ultiro.se';
        console.log(`Using careers config: Sending to ${toEmail} using ${authUser}`);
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
      },
      tls: {
        rejectUnauthorized: false,
      },
    });

    // Create a more descriptive email subject based on form type and position
    let emailSubject = `New Submission: ${formType}`;
    
    // For career applications, make the position more prominent in the subject
    if (configType === 'careers') {
      emailSubject = `Job Application: ${formType}`;
    }
    
    // Add applicant information to the subject
    if (formData.name) {
      emailSubject += ` - ${formData.name}`;
    } else if (formData.organizationName) {
      emailSubject += ` - ${formData.organizationName}`;
    } else if (formData.email) {
      emailSubject += ` - ${formData.email}`;
    }

    // Create a more descriptive email body based on form type
    let emailBodyHtml = '';
    
    // For career applications, create a more professional HR-friendly format
    if (configType === 'careers') {
      emailBodyHtml = `
        <h1>New Job Application</h1>
        <p><strong>Position:</strong> ${formType}</p>
        <p><strong>Source Page:</strong> ${req.body.sourcePage || 'Career Page'}</p>
        <hr>
        <h2>Applicant Information</h2>
      `;
    } else {
      emailBodyHtml = `<h1>New ${formType} Submission</h1>`;
      emailBodyHtml += `<p><strong>Form Type:</strong> ${formType}</p>`;
    }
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
    
    // Log the email options for debugging
    console.log('Mail options:', {
      from: mailOptions.from,
      to: mailOptions.to,
      cc: mailOptions.cc,
      subject: mailOptions.subject
    });

    console.log(`Attempting to send email to: ${typeof mailOptions.to === 'string' ? mailOptions.to : mailOptions.to.join(', ')}`);
    try {
      console.log('Attempting to send email with credentials:', { 
        user: authUser, 
        configType: configType,
        service: 'gmail',
        hasPassword: !!authPass,
        passwordLength: authPass ? authPass.length : 0
      });
      
      console.log('Using nodemailer transporter with config:', {
        service: 'gmail',
        auth: {
          user: authUser,
          passLength: authPass ? authPass.length : 0
        },
        tls: { rejectUnauthorized: false }
      });
      
      const info = await transporter.sendMail(mailOptions);
      console.log('Email sent successfully:', info.messageId);
      console.log('Full email response:', JSON.stringify(info, null, 2));
      
      return res.status(200).json({ 
        message: 'Email sent successfully!',
        details: {
          messageId: info.messageId,
          to: mailOptions.to,
          subject: mailOptions.subject
        }
      });
    } catch (error) {
      console.error('Error sending email:', error);
      
      // Ensure proper content type
      res.setHeader('Content-Type', 'application/json');
      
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
        return res.status(500).json({ 
          message: 'Email server authentication failed. Please check server credentials.',
          details: 'SMTP authentication error with Gmail. Verify app password is correct.',
          code: error.code || 'AUTH_ERROR'
        });
      } else if (error.code === 'ESOCKET') {
        return res.status(500).json({ 
          message: 'Network error when connecting to email server.',
          code: 'NETWORK_ERROR',
          details: error.message || 'Socket connection error'
        });
      } else if (error.code === 'EENVELOPE') {
        return res.status(500).json({ 
          message: 'Invalid email address format for sender or recipient.',
          code: 'ADDRESS_ERROR',
          details: error.message || 'Invalid email address format'
        });
      }
      
      // Create a safe error object that can be stringified to JSON
      const safeError = {
        message: 'Failed to send email. Please try again later.',
        code: error.code || 'UNKNOWN',
        details: error.message || 'Unknown error'
      };
      
      return res.status(500).json(safeError);
    }
  } catch (error) {
    console.error('Error sending email:', error);
    
    // Ensure the response has the correct content type
    res.setHeader('Content-Type', 'application/json');
    
    // Log the error details for backend debugging
    let errorMessage = 'Failed to send email.';
    if (error.message) {
      errorMessage += ` Details: ${error.message}`;
    }
    
    // More specific error messages based on error codes can be added here if needed
    if (error.responseCode === 535) { // SMTP authentication error
        errorMessage = 'Email server authentication failed. Please check server credentials.';
    } else if (error.code === 'EENVELOPE') {
        errorMessage = 'Invalid email address for sender or recipient.';
    } else if (error.code === 'ECONNREFUSED') {
        errorMessage = 'Connection to email server refused. Please check network settings.';
    }
    
    // Create a safe error object that can be stringified to JSON
    const safeError = {
      message: errorMessage,
      code: error.code || 'UNKNOWN',
      details: error.message || 'No additional details available'
    };
    
    return res.status(500).json(safeError);
  }
});

// Handle all other routes for client-side routing
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
