export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Could not reach the Dashora service. Please try again in a moment.');
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('The Dashora service returned an invalid response.');
  }
  if (!response.ok) throw new Error(result.error || 'Your request could not be completed.');
  return result;
}
