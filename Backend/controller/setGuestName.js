export async function setGuestName(driver, name = 'Recap.AI') {
  const success = await driver.executeScript(`
    (() => {
      const input = document.querySelector(
        'input[aria-label="Your name"]'
      );

      if (!input) return false;

      input.focus();
      input.value = '${name}';

      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));

      return true;
    })();
  `);
 console.log(success ? "Guest name set successfully." : "Failed to set guest name.");
}
