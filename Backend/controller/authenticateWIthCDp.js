export async function authenticateWithCdp(url, username , password, driver) {
  // Build the driver with Chrome options (if needed)
  

  try {
    // Cast the driver to ChromiumDriver to access DevTools
    // In JS, the driver instance automatically has DevTools capabilities
    const cdpConnection = await driver.createCDPConnection('page');

    // Enable network domain and set extra HTTP headers for authentication
    await cdpConnection.execute(
      'Network.enable',
      {}
    );

    // Encode credentials in Base64
    const encodedCredentials = Buffer.from(`${username}:${password}`).toString('base64');
    const headers = {
      'Authorization': `Basic ${encodedCredentials}`
    };

    // Set the headers
    await cdpConnection.execute(
      'Network.setExtraHTTPHeaders',
      { headers }
    );

    // Navigate to the authenticated URL
    await driver.get(url);
    
    // Optional: add some wait or validation to ensure login was successful
    console.log(`Navigated to ${url} successfully with authentication.`);
    return {
      status: 'success',
      message: 'Authenticated and navigated to URL successfully'  

    }

  } catch (error) {
    console.error('Authentication failed or an error occurred:', error);
  } finally {
    // await driver.quit(); // Uncomment to close the browser
  }
}