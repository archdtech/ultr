const express = require('express');
const path = require('path');
const cors = require('cors');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3001;

// Comprehensive CORS setup
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Simple home route to verify server is running
app.get('/', (req, res) => {
  res.send('Ultiro Email API is running');
});

// Test endpoint for debugging
app.get('/test', (req, res) => {
  res.json({ 
    message: 'Test endpoint working',
    env: {
      hasUserGeneral: !!process.env.EMAIL_USER_GENERAL,
      hasPassGeneral: !!process.env.EMAIL_PASS_GENERAL,
      hasToGeneral: !!process.env.EMAIL_TO_GENERAL
    }
  });
});

// Email sending endpoint
app.post('/api/send-email', async (req, res) => {
  try {
    const data = req.body;
    const { formType, emailConfigType, ...formData } = data;

    if (!formType || !formData.email) {
      return res.status(400).json({ message: 'Missing formType or email in request body' });
    }

    // For now, use console logging since email might not be configured
    console.log('=== EMAIL SUBMISSION ===');
    console.log('Form Type:', formType);
    console.log('Email Config Type:', emailConfigType || 'general');
    console.log('Form Data:', formData);
    console.log('========================');

    // If email credentials are available, try to send email
    if (process.env.EMAIL_USER_GENERAL && process.env.EMAIL_PASS_GENERAL) {
      try {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: process.env.EMAIL_USER_GENERAL,
            pass: process.env.EMAIL_PASS_GENERAL,
          },
        });

        const emailSubject = `New ${formType} - ${formData.name || formData.email}`;
        let emailBodyHtml = `<h1>New ${formType}</h1>`;

        for (const [key, value] of Object.entries(formData)) {
          const formattedKey = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
          emailBodyHtml += `<p><strong>${formattedKey}:</strong> ${value || 'N/A'}</p>`;
        }

        const mailOptions = {
          from: `"Ultiro Forms" <${process.env.EMAIL_USER_GENERAL}>`,
          to: process.env.EMAIL_TO_GENERAL || 'info@ultiro.se',
          subject: emailSubject,
          html: emailBodyHtml,
        };

        await transporter.sendMail(mailOptions);
        console.log('Email sent successfully');
      } catch (emailError) {
        console.error('Email sending failed:', emailError.message);
        // Continue with success response even if email fails
      }
    } else {
      console.log('Email credentials not configured, form data logged only');
    }

    return res.status(200).json({ 
      message: 'Form submitted successfully!',
      details: {
        formType,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error processing form:', error);
    return res.status(500).json({ 
      message: 'Failed to process form submission.',
      error: error.message 
    });
  }
});

// Start the server
app.listen(port, '0.0.0.0', () => {
  console.log(`Email API server running on port ${port}`);
});