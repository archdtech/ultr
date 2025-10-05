const { Resend } = require('resend');

// Simple test function to verify Resend configuration
async function testResend() {
  console.log('Testing Resend email configuration...');
  
  // Check if API key is available
  if (!process.env.RESEND_API_KEY) {
    console.error('❌ RESEND_API_KEY environment variable not set');
    return false;
  }
  
  console.log('✅ RESEND_API_KEY found in environment');
  
  // Initialize Resend
  const resend = new Resend(process.env.RESEND_API_KEY);
  
  try {
    // Test email sending with a simple message
    const result = await resend.emails.send({
      from: 'Ultiro Test <onboarding@resend.dev>',
      to: ['info@ultiro.se'],
      subject: 'Resend Test - Integration Working',
      html: '<h1>✅ Resend Integration Test Successful</h1><p>This email confirms that Resend is properly configured and working with your Ultiro application.</p><p>Timestamp: ' + new Date().toISOString() + '</p>',
    });
    
    console.log('✅ Test email sent successfully!');
    console.log('Email ID:', result.id);
    return true;
    
  } catch (error) {
    console.error('❌ Failed to send test email:', error.message);
    return false;
  }
}

// Export for use in other files or run directly
module.exports = { testResend };

// If running this file directly
if (require.main === module) {
  testResend().then(success => {
    console.log(success ? '✅ All tests passed!' : '❌ Tests failed!');
    process.exit(success ? 0 : 1);
  });
}