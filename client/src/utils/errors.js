/** Human-readable message for any API/network error. */
export function getErrorMessage(error, fallback = 'Something went wrong') {
  if (!error) return fallback;
  if (error.response?.data?.message) return error.response.data.message;
  if (error.response?.status >= 500) return 'The server is unavailable right now. Please try again shortly.';
  if (error.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
  if (error.request && !error.response) return 'Cannot reach the server. Check your connection.';
  return error.message || fallback;
}

/** Maps the API's errors[] array to { field: message } for inline form errors. */
export function getFieldErrors(error) {
  const list = error?.response?.data?.errors || [];
  return Object.fromEntries(list.filter((e) => e.field).map((e) => [e.field, e.message]));
}
