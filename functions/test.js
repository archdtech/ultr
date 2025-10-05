// Simple test function to verify Netlify Functions are working
exports.handler = async function(event, context) {
  console.log('Test function called with method:', event.httpMethod);
  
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
    // Create response payload
    const responseData = {
      message: "Netlify Functions are working correctly!",
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'unknown',
      requestMethod: event.httpMethod,
      path: event.path,
      success: true
    };
    
    console.log('Sending test response:', responseData);
    
    // Return successful response
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(responseData)
    };
  } catch (error) {
    console.error('Error in test function:', error);
    
    // Always return a valid JSON response even in case of error
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        message: "Error in test function",
        error: error.message || 'Unknown error',
        success: false
      })
    };
  }
};
