import { Router } from 'express';
import { createAvatar, createLogin, getStream, putLook, putWorld } from '../controllers/village.controller.js';

const router = Router();
router.get('/stream', getStream);
router.post('/avatars', createAvatar);
router.post('/login', createLogin);
router.put('/world', putWorld);
router.put('/look', putLook);

export default router;
