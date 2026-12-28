import { Router } from 'express';
import { ROUTES } from '../constants/routes';
import { authProxy } from '../services/auth.proxy';
import { carProxy } from '../services/car.proxy';
import { garageProxy } from '../services/garage.proxy';
import { garageAuthMiddleware } from '../middleware/garage-auth.middleware';
import { carsAuthMiddleware } from '../middleware/cars-auth.middleware';
import { communityProxy } from '../services/community.proxy';
import { companiesProxy, draftCompaniesProxy, partnersProxy } from '../services/b2b.proxy';
import { adminProxy } from '../services/admin.proxy';
import { adminOverviewHandler } from '../services/admin-overview';
import { demoGarageHandler } from '../services/demo-garage';
import { adminAuthMiddleware } from '../middleware/admin-auth.middleware';
import { guardUpstream } from '../services/circuit-breaker';
import { upstreamBreakers } from '../services/upstream-breakers';

const router = Router();

// Each proxy sits behind its service's circuit breaker (AUT-9): while the service is
// down, requests are refused at once instead of waiting for it to time out.
const userGuard = guardUpstream(upstreamBreakers.user);
const carGuard = guardUpstream(upstreamBreakers.car);

router.use(ROUTES.AUTH, userGuard, authProxy);
router.use(ROUTES.COMMUNITY, userGuard, communityProxy);
router.use(ROUTES.COMPANIES, userGuard, companiesProxy);
router.use(ROUTES.DRAFT_COMPANIES, userGuard, draftCompaniesProxy);
router.use(ROUTES.PARTNERS, userGuard, partnersProxy);
router.use(ROUTES.ADMIN, adminAuthMiddleware);
router.get(`${ROUTES.ADMIN}/overview`, adminOverviewHandler);
// Composed here: user-service checks, car-service fills (AUT-92).
router.post(`${ROUTES.ADMIN}/demo-accounts/:userId/garage`, demoGarageHandler);
router.use(ROUTES.ADMIN, userGuard, adminProxy);
router.use(ROUTES.CARS, carsAuthMiddleware, carGuard, carProxy);
router.use(ROUTES.GARAGE, garageAuthMiddleware, carGuard, garageProxy);

router.get('/', (_req, res) => {
  res.json({ status: 'Gateway is ready! Happy coding...' });
});

export default router;
