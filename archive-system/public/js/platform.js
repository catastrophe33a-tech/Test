// What the screens need from the place they run in. The trial page puts its own version in place of this file.
export const platform = {
  request: (url, init) => fetch(url, init),
  // Opens a file or a print page from the server. Without it, screens use ordinary links.
  open: null,
  canPrint: true,
  // Ready accounts shown on the sign-in screen of the trial.
  accounts: null,
  reset: null
};
