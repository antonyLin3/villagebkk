// Model: the shape of the data.
export class Health {
  constructor({ status, uptime }) {
    this.status = status;
    this.uptime = uptime;
    this.timestamp = new Date().toISOString();
  }
}
