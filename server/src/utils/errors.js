/** An error whose message is safe and useful to show to the person using the site. */
export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}
export const badRequest = (m, fields) => new HttpError(400, m, fields);
export const unauthorized = (m = 'Log in to continue.') => new HttpError(401, m);
export const forbidden = (m = 'Your account does not have access to this.') => new HttpError(403, m);
export const notFound = (what = 'Page') => new HttpError(404, `${what} not found.`);
export const conflict = (m) => new HttpError(409, m);
