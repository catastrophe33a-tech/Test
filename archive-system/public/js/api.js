import { platform } from './platform.js';

export class ApiError extends Error {
  constructor(message, code, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

let signedOut = () => {};
export const onSignedOut = listener => { signedOut = listener; };

async function call(method, path, { body, raw, headers } = {}) {
  let response;
  try {
    response = await platform.request(path, {
      method,
      headers: body === undefined ? headers : { 'content-type': 'application/json', ...headers },
      body: body === undefined ? raw : JSON.stringify(body)
    });
  } catch {
    throw new ApiError('تعذّر الاتصال. ما كتبته محفوظ في هذه الصفحة، حاول من جديد.', 'offline', 0);
  }
  const data = await response.json().catch(() => null);
  if (response.ok && data) return data;
  if (response.status === 401 && data?.code === 'signed_out') signedOut();
  throw new ApiError(data?.error ?? 'لم يصل رد مفهوم من الخادم. حاول من جديد.', data?.code ?? 'server', response.status);
}

export const get = path => call('GET', path);
export const post = (path, body = {}) => call('POST', path, { body });
export const put = (path, body) => call('PUT', path, { body });
export const patch = (path, body) => call('PATCH', path, { body });
export const del = path => call('DELETE', path, { body: {} });
export const upload = (path, bytes, headers) => call('POST', path, { raw: bytes, headers });
