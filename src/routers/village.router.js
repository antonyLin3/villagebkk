import { Router } from 'express';
import { createAvatar, createIslandPreview, putIsland, createLogin, getStream, putLook, putWorld } from '../controllers/village.controller.js';

const router = Router();
router.get('/stream', getStream);
router.post('/avatars', createAvatar);
router.post('/login', createLogin);
router.put('/world', putWorld);
router.put('/look', putLook);
router.post('/island', createIslandPreview);
router.put('/island', putIsland);

export default router;
