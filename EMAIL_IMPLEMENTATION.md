# Email Form Implementation with Google SMTP

This document outlines the implementation of email sending functionality from web forms to a group email address (info@ultiro.se) using Google SMTP in a React + Express application deployed on Replit.

## Overview

The application allows users to submit forms that send emails to specific email addresses based on the form type. The implementation uses:

- **Frontend**: React with TypeScript
- **Backend**: Express.js
- **Email Service**: Nodemailer with Gmail SMTP
- **Deployment**: Replit

### Form Types and Email Routing

| Form Type | Email Config Type | Sends To | Notes |
|-----------|------------------|----------|-------|
| Founder Application | `founder_group` | info@ultiro.se | Uses general credentials |
| CEO Co-founder Application | `careers` | careers@ultiro.se | Uses careers credentials |
| General Contact | `general` | EMAIL_TO_GENERAL | Default fallback |

## Environment Setup

### Required Environment Variables

Set these in Replit Secrets or a local `.env` file:

```
EMAIL_USER_GENERAL=your-email@gmail.com
EMAIL_PASS_GENERAL=your-gmail-app-password
EMAIL_TO_GENERAL=your-email@gmail.com
```

For multiple email configurations:

```
EMAIL_USER_CAREERS=careers-email@gmail.com
EMAIL_PASS_CAREERS=careers-gmail-app-password
EMAIL_TO_CAREERS=careers@ultiro.se

EMAIL_USER_INFO=info-email@gmail.com
EMAIL_PASS_INFO=info-gmail-app-password
EMAIL_TO_INFO=info@ultiro.se
```

### Gmail App Password

1. Go to your Google Account → Security
2. Enable 2-Step Verification
3. Create an App Password
4. Use this password in your environment variables

## Frontend Implementation

### Form Components (React + TypeScript)

#### 1. Founder Application Form

```tsx
// src/pages/ApplyFounder.tsx
const ApplyFounder = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    linkedin: '',
    message: '',
    formType: 'Founder Application'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState({ type: '', message: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Validate form
    if (!formData.name || !formData.email || !formData.message) {
      setSubmitStatus({ 
        type: 'error', 
        message: 'Please fill in all required fields.' 
      });
      setIsSubmitting(false);
      return;
    }

    // Prepare data with email configuration type
    const submissionData = {
      ...formData,
      formType: 'Founder Application',
      emailConfigType: 'founder_group' // Key for routing to group email
    };

    try {
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submissionData),
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error || 'Failed to submit.');
      }
      
      // Success handling
      setSubmitStatus({ 
        type: 'success', 
        message: 'Application submitted successfully!' 
      });
      // Reset form
      setFormData({ name: '', email: '', phone: '', linkedin: '', message: '', formType: 'Founder Application' });
    } catch (error) {
      // Error handling
      setSubmitStatus({ 
        type: 'error', 
        message: error.message || 'An unexpected error occurred.' 
      });
    }
    
    setIsSubmitting(false);
  };

  // Form JSX implementation...
};
```

#### 2. CEO Co-founder Application Form

```tsx
// src/pages/careers/CEOCofounder.tsx
const CEOCofounder = () => {
  const initialFormData = {
    name: '',
    email: '',
    phone: '',
    resume: null as File | null,
    coverLetter: '',
    linkedin: '',
    formType: 'CEO Co-founder Application',
    emailConfigType: 'careers',
    sourcePage: 'CEO-Cofounder Page'
  };
  
  // State management
  const [formData, setFormData] = useState(initialFormData);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState({ type: '', message: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Validate form
    if (!formData.name || !formData.email || !formData.resume) {
      setSubmitStatus({ type: 'error', message: 'Please fill in all required fields.' });
      setIsSubmitting(false);
      return;
    }

    // Prepare data for submission
    const { resume, ...textData } = formData;
    const submissionData = {
      ...textData,
      resumeName: resume ? resume.name : 'Not provided',
      position: 'CEO Co-founder',
      sourcePage: 'CEO-Cofounder Page',
    };

    console.log('Submitting CEO Co-founder application:', submissionData);
    
    try {
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submissionData),
      });
      
      // Handle response
      if (response.ok) {
        const result = await response.json();
        setSubmitStatus({ type: 'success', message: result.message || 'Application submitted successfully!' });
        setFormData(initialFormData); // Reset form
      } else {
        const errorResult = await response.json();
        setSubmitStatus({ type: 'error', message: errorResult.message || 'There was an error submitting your application.' });
      }
    } catch (error) {
      console.error('Error submitting application:', error);
      setSubmitStatus({ type: 'error', message: error.message || 'An unexpected error occurred.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Form JSX implementation...
};
```

## Backend Implementation

### Express Server with Nodemailer

```javascript
const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('dist'));

// Email sending endpoint
app.post('/api/send-email', async (req, res) => {
  try {
    const { formType, emailConfigType, ...formData } = req.body;
    
    if (!formType || !formData.email) {
      return res.status(400).json({ 
        message: 'Missing required fields' 
      });
    }

    // Configure email credentials based on form type
    let authUser, authPass, toEmail;
    const configType = emailConfigType || 'general';
    
    switch (configType) {
      case 'founder_group':
        // Use general credentials for authentication
        authUser = process.env.EMAIL_USER_GENERAL;
        authPass = process.env.EMAIL_PASS_GENERAL;
        // Send to the group email address
        toEmail = 'info@ultiro.se';
        break;
      case 'careers':
        // Use careers credentials for authentication
        authUser = process.env.EMAIL_USER_CAREERS;
        authPass = process.env.EMAIL_PASS_CAREERS;
        // Send to the careers email address
        toEmail = 'careers@ultiro.se';
        console.log(`Using careers config: Sending to ${toEmail} using ${authUser}`);
        break;
      // Other email configurations...
      default:
        authUser = process.env.EMAIL_USER_GENERAL;
        authPass = process.env.EMAIL_PASS_GENERAL;
        toEmail = process.env.EMAIL_TO_GENERAL;
    }

    // Validate email configuration
    if (!authUser || !authPass || !toEmail) {
      return res.status(500).json({ 
        message: 'Server email configuration error.' 
      });
    }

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

    // Build email subject and body based on form type
    let emailSubject = `New Submission: ${formType}`;
    
    // For career applications, make the position more prominent in the subject
    if (configType === 'careers') {
      emailSubject = `Job Application: ${formType}`;
      
      // If position is specified, include it in the subject
      if (formData.position) {
        emailSubject = `Job Application: ${formData.position}`;
      }
    }
    
    if (formData.name) {
      emailSubject += ` - ${formData.name}`;
    }

    // Create a more descriptive email body based on form type
    let emailBodyHtml = '';
    
    // For career applications, create a more professional HR-friendly format
    if (configType === 'careers') {
      emailBodyHtml = `
        <h1>New Job Application</h1>
        <p><strong>Position:</strong> ${formData.position || formType}</p>
        <p><strong>Source Page:</strong> ${formData.sourcePage || 'Career Page'}</p>
        <hr>
        <h2>Applicant Information</h2>
      `;
    } else {
      emailBodyHtml = `<h1>New ${formType} Submission</h1>`;
    }
    
    for (const [key, value] of Object.entries(formData)) {
      const formattedKey = key.replace(/([A-Z])/g, ' $1')
        .replace(/^./, str => str.toUpperCase());
      emailBodyHtml += `<p><strong>${formattedKey}:</strong> ${value || 'N/A'}</p>`;
    }

    // Support for multiple recipients
    const recipients = toEmail.includes(',') 
      ? toEmail.split(',').map(email => email.trim()) 
      : toEmail;
    
    // Configure email options
    const mailOptions = {
      from: `"Ultiro Forms" <${authUser}>`,
      to: recipients,
      cc: process.env.EMAIL_TO_GENERAL, // Always CC the general email
      subject: emailSubject,
      html: emailBodyHtml,
    };

    // Send email
    const info = await transporter.sendMail(mailOptions);
    
    return res.status(200).json({ 
      message: 'Email sent successfully!',
      details: {
        messageId: info.messageId,
        to: mailOptions.to
      }
    });

  } catch (error) {
    console.error('Error sending email:', error);
    return res.status(500).json({ 
      message: `Failed to send email. Details: ${error.message}` 
    });
  }
});

// Client-side routing fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
```

## Replit Deployment Configuration

### Package.json

```json
{
  "name": "your-app-name",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "start-prod": "npm run build && node server.cjs"
  },
  "dependencies": {
    "express": "^4.18.2",
    "nodemailer": "^7.0.3",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
    // other dependencies...
  }
}
```

### .replit Configuration

```toml
run = "npm run start-prod"
modules = ["nodejs-18:v18-20240328-2d33f9d"]
hidden = [".config", "package-lock.json"]
entrypoint = "server.cjs"

[nix]
channel = "stable-22_11"

[deployment]
deploymentTarget = "static"
build = ["npm", "run", "build"]
publicDir = "dist"

[[deployment.rewrites]]
from = "/api/*"
to = "/api/$1"

[[deployment.rewrites]]
from = "/*"
to = "/index.html"

[[ports]]
localPort = 3000
externalPort = 80
```

## Troubleshooting

### Common Issues and Solutions

1. **404 Not Found for API Endpoints**
   - Check Replit routing configuration
   - Ensure `/api/*` routes are properly configured

2. **"Unexpected end of JSON input" Error**
   - Check that the request body is valid JSON
   - Add error handling for JSON parsing

3. **Email Authentication Failures**
   - Verify Gmail app password is correct
   - Ensure 2-Step Verification is enabled on the Google account

4. **Environment Variables Not Available**
   - Check Replit Secrets configuration
   - Use `/api/debug` endpoint to verify environment variables are loaded

## Debugging Tools

### Debug Endpoint

```javascript
app.get('/api/debug', (req, res) => {
  const envVars = {
    EMAIL_USER_GENERAL: process.env.EMAIL_USER_GENERAL ? '✓ Set' : '✗ Missing',
    EMAIL_PASS_GENERAL: process.env.EMAIL_PASS_GENERAL ? '✓ Set' : '✗ Missing',
    EMAIL_TO_GENERAL: process.env.EMAIL_TO_GENERAL ? '✓ Set' : '✗ Missing'
  };
  
  res.json({
    timestamp: new Date().toISOString(),
    environment: envVars,
    server: {
      platform: process.platform,
      nodeVersion: process.version,
      uptime: process.uptime() + ' seconds'
    }
  });
});
```

## Security Considerations

1. **Never hardcode email credentials** in your source code
2. **Use environment variables** for all sensitive information
3. **Implement rate limiting** to prevent abuse of your email endpoint
4. **Validate form input** on both client and server side
5. **Use HTTPS** for all communications

## Testing the Implementation

### Testing the CEO-Cofounder Form

1. Navigate to `/careers/ceo-cofounder` in your application
2. Fill out the form with test data:
   - Name: Test Applicant
   - Email: your-test-email@example.com
   - Resume: Upload a test file
   - Other fields as needed
3. Submit the form
4. Check the browser console for any errors
5. Check the server logs for email sending status
6. Verify that an email is received at careers@ultiro.se with:
   - Subject: "Job Application: CEO Co-founder - Test Applicant"
   - Position information in the email body
   - Source page information showing "CEO-Cofounder Page"

### Testing the Founder Application Form

1. Navigate to `/apply-founder` in your application
2. Fill out the form with test data
3. Submit the form
4. Verify that an email is received at info@ultiro.se

## Conclusion

This implementation successfully enables sending emails from web forms to specific email addresses based on form type using Google SMTP. The key factors for success were:

1. Proper environment variable configuration in Replit
2. Correct Gmail app password setup
3. Appropriate routing configuration for API endpoints
4. Form-specific email routing with clear position information
5. Robust error handling and logging
6. Comprehensive debugging tools

By following this implementation, you can reliably send emails from your web forms to group email addresses while maintaining security and reliability.
