// Debug function to check environment variables and configuration
exports.handler = async function(event, context) {
  // Set CORS headers for all responses
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Origin, X-Requested-With',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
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
  
  try {
    // Get available environment variables (safely)
    const envVars = Object.keys(process.env)
      .filter(key => key.includes('EMAIL_'))
      .reduce((obj, key) => {
        // Only show if variables exist, not their values for security
        obj[key] = process.env[key] ? 
          (key.includes('PASS') ? `[Set - ${process.env[key].length} chars]` : `[Set - ${process.env[key].substring(0, 3)}...]`) : 
          '[Not set]';
        return obj;
      }, {});
    
    // Create response payload with safe debugging info
    const responseData = {
      message: "Debug information",
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'unknown',
      netlifyEnvironment: process.env.NETLIFY || 'Not running on Netlify',
      emailConfigAvailable: {
        general: !!(process.env.EMAIL_USER_GENERAL && process.env.EMAIL_PASS_GENERAL),
        careers: !!(process.env.EMAIL_USER_CAREERS && process.env.EMAIL_PASS_CAREERS),
        info: !!(process.env.EMAIL_USER_INFO && process.env.EMAIL_PASS_INFO),
        founderGroup: !!process.env.EMAIL_TO_FOUNDER_GROUP,
        partnerGroup: !!process.env.EMAIL_TO_PARTNER_GROUP
      },
      envVars: envVars,
      requestInfo: {
        method: event.httpMethod,
        path: event.path,
        headers: event.headers
      }
    };
    
    console.log('Debug endpoint called, returning configuration information');
    
    // Return successful response
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(responseData)
    };
  } catch (error) {
    console.error('Error in debug function:', error);
    
    // Always return a valid JSON response even in case of error
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        message: "Error in debug function",
        error: error.message || 'Unknown error',
        success: false
      })
    };
  }
};
