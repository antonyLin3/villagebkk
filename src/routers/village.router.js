import { Router } from 'express';
import { createAvatar, createLogin, createTalk, getStream, getVillage, putLook, putThings, putWorld } from '../controllers/village.controller.js';

const router = Router();
router.get('/stream', getStream);
router.get('/village', getVillage);
router.post('/avatars', createAvatar);
router.post('/login', createLogin);
router.put('/world', putWorld);
router.put('/look', putLook);
router.put('/things', putThings);
router.post('/talk', createTalk);

export default router;
