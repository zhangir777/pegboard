/** Today's date in the visitor's time zone. Tests replace `today`. */
export const Clock = {
  today() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  },
};
