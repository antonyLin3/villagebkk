import { randomUUID } from 'node:crypto';

// Model: the shape of the data. An avatar stands in for one participant.
export class Avatar {
  constructor({ name, nationality, personality, hobbies, look }) {
    this.id = randomUUID();
    this.name = name;
    this.nationality = nationality; // never sent to any phone
    this.personality = personality;
    this.hobbies = hobbies;
    this.look = look;
    this.at = this.id; // the world it is standing in; a world's id is its owner's avatar id
    this.world = null;
    this.tokenHash = null;
    this.createdAt = new Date().toISOString();
  }
}
