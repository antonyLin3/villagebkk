import { randomUUID } from 'node:crypto';

// Model: the shape of the data. An avatar stands in for one participant.
export class Avatar {
  constructor({ name, appearance, personality, hobbies, worldType, look }) {
    this.id = randomUUID();
    this.name = name;
    this.appearance = appearance; // what the participant asked their character to look like
    this.personality = personality;
    this.hobbies = hobbies;
    this.worldType = worldType; // the kind of world they asked for
    this.look = look;
    this.at = this.id; // the world it is standing in; a world's id is its owner's avatar id
    this.world = null;
    this.tokenHash = null;
    this.createdAt = new Date().toISOString();
  }
}
