/** First entry of FRONTEND_URL: the public web origin used in links and redirects. */
export function frontendOrigin(frontendUrl: string): string {
  return (frontendUrl.split(',')[0] ?? '').trim().replace(/\/+$/, '');
}
