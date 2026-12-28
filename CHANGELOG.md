# [1.12.0](https://github.com/maksym-nezhurin/gateway/compare/v1.11.0...v1.12.0) (2026-12-28)


### Features

* **admin:** fill a demo account's garage from the admin app ([18a0394](https://github.com/maksym-nezhurin/gateway/commit/18a03945b46ebe798a81f2baa3922f559da6ee4a))

# [1.11.0](https://github.com/maksym-nezhurin/gateway/compare/v1.10.0...v1.11.0) (2026-12-28)


### Features

* **auth:** demo accounts are read-only ([496c2d3](https://github.com/maksym-nezhurin/gateway/commit/496c2d318658165b62799533e6a2711cda45f34a))

# [1.10.0](https://github.com/maksym-nezhurin/gateway/compare/v1.9.1...v1.10.0) (2026-12-28)


### Features

* **proxy:** circuit breaker per backend service (AUT-9) ([06ccd99](https://github.com/maksym-nezhurin/gateway/commit/06ccd997ce837f48b4ea788e58fb1def1803ddc2))

## [1.9.1](https://github.com/maksym-nezhurin/gateway/compare/v1.9.0...v1.9.1) (2026-12-28)


### Bug Fixes

* **garage:** stop sending x-organization-ids to car-service ([84a268e](https://github.com/maksym-nezhurin/gateway/commit/84a268ea35cbc1e7106dd14066a861398c4e59d1)), closes [car-service#41](https://github.com/car-service/issues/41)

# [1.9.0](https://github.com/maksym-nezhurin/gateway/compare/v1.8.0...v1.9.0) (2026-12-23)


### Features

* **cars:** pass the admin's countries to car-service admin routes ([a50982a](https://github.com/maksym-nezhurin/gateway/commit/a50982a74cd8edd164413be836f064f8d963cb0c))

# [1.8.0](https://github.com/maksym-nezhurin/gateway/compare/v1.7.0...v1.8.0) (2026-12-23)


### Features

* **gateway:** let moderators into car-service admin routes (AUT-147) ([a46f0a5](https://github.com/maksym-nezhurin/gateway/commit/a46f0a54349275c3730bbee99cff69b290763d74)), closes [car-service#38](https://github.com/car-service/issues/38)

# [1.7.0](https://github.com/maksym-nezhurin/gateway/compare/v1.6.0...v1.7.0) (2026-12-23)


### Features

* **gateway:** x-organization-roles on workshop routes, staff gate on /v1/admin (AUT-146) ([a8852a2](https://github.com/maksym-nezhurin/gateway/commit/a8852a2a247f1431baf8a4aed22a31a562d10e00))

# [1.6.0](https://github.com/maksym-nezhurin/gateway/compare/v1.5.0...v1.6.0) (2026-10-27)


### Features

* **garage:** resolve workshop membership for /v1/garage/partner/* (AUT-81) ([fb628b8](https://github.com/maksym-nezhurin/gateway/commit/fb628b883f60ae0cf642d162c8f2732c312af507))

# [1.5.0](https://github.com/maksym-nezhurin/gateway/compare/v1.4.0...v1.5.0) (2026-10-22)


### Bug Fixes

* **gateway:** say why a proxied service is unavailable instead of always 'waking up' ([a76db3a](https://github.com/maksym-nezhurin/gateway/commit/a76db3adcaee869671108a6ccfa5f88169b7cb32))
* **gateway:** use the shared unavailable handler for every proxy ([e1ac0ca](https://github.com/maksym-nezhurin/gateway/commit/e1ac0cae5822e6fddc39320f4754326de0eee0a8))


### Features

* **cars:** require admin role for /v1/cars/admin/* (AUT-48) ([738f859](https://github.com/maksym-nezhurin/gateway/commit/738f85980ff90e8ee0506aa9d525c1eb8bbea20e))

# [1.4.0](https://github.com/maksym-nezhurin/gateway/compare/v1.3.0...v1.4.0) (2026-08-18)


### Features

* **admin:** compose overview from auth-service + car-service ([29c010e](https://github.com/maksym-nezhurin/gateway/commit/29c010ecfb0b26d6d737d7c499fb52f1d6fd08ff))

# [1.3.0](https://github.com/maksym-nezhurin/gateway/compare/v1.2.0...v1.3.0) (2026-08-18)


### Features

* **b2b:** proxy companies/draft-companies/partners/admin to user-service ([66f4fa3](https://github.com/maksym-nezhurin/gateway/commit/66f4fa355fc029fd7d6d9fe6c809a99ad87fb6ad))

# [1.2.0](https://github.com/maksym-nezhurin/gateway/compare/v1.1.1...v1.2.0) (2026-08-14)


### Features

* **cars:** auth-gate /v1/cars/* — strip spoofable headers, verify roles ([ac13a83](https://github.com/maksym-nezhurin/gateway/commit/ac13a83633a88f27cc3e63170c1ca37cf390d0c3))

## [1.1.1](https://github.com/maksym-nezhurin/gateway/compare/v1.1.0...v1.1.1) (2026-06-04)


### Bug Fixes

* **health:** probe car-service at /health; drop autivo.pl from CORS ([182a893](https://github.com/maksym-nezhurin/gateway/commit/182a8935098dfc9749750b6596f12c76f2cb6eed))

# [1.1.0](https://github.com/maksym-nezhurin/gateway/compare/v1.0.8...v1.1.0) (2026-06-03)


### Features

* **gateway:** proxy /v1/community to user-service ([0daa7b2](https://github.com/maksym-nezhurin/gateway/commit/0daa7b258c09419b9e41def7e16a0f5e849ae339))

## [1.0.8](https://github.com/maksym-nezhurin/gateway/compare/v1.0.7...v1.0.8) (2026-06-01)


### Bug Fixes

* **auth:** align JWT secret with user-service access token ([013e1f3](https://github.com/maksym-nezhurin/gateway/commit/013e1f3dc96fd82a471a755ba6845c2a4c0025d7))

## [1.0.7](https://github.com/maksym-nezhurin/gateway/compare/v1.0.6...v1.0.7) (2026-06-01)


### Bug Fixes

* **security:** require JWT for private garage routes ([4b65a9c](https://github.com/maksym-nezhurin/gateway/commit/4b65a9c51a97c401eee16da7927fe0344babf1d1))

## [1.0.6](https://github.com/maksym-nezhurin/gateway/compare/v1.0.5...v1.0.6) (2026-05-30)


### Bug Fixes

* **cors:** allow autivo.pl and localhost:3000 for prod client launch. ([ee7a22a](https://github.com/maksym-nezhurin/gateway/commit/ee7a22a13e9e4ee97237205e950a599c9f7385c4))
* **cors:** restore localhost:3005 for local dev. ([a7a81b4](https://github.com/maksym-nezhurin/gateway/commit/a7a81b46f76e39beed592ad21d972c6b5f960d74))

## [1.0.5](https://github.com/maksym-nezhurin/gateway/compare/v1.0.4...v1.0.5) (2026-05-17)


### Bug Fixes

* use compiled dist for production start on Render. ([2349276](https://github.com/maksym-nezhurin/gateway/commit/23492760b4832a00bd295b8e194e3d4de094296d))

## [1.0.4](https://github.com/maksym-nezhurin/gateway/compare/v1.0.3...v1.0.4) (2026-05-17)


### Bug Fixes

* **build:** install TypeScript and [@types](https://github.com/types) on Render production installs. ([0c50a6a](https://github.com/maksym-nezhurin/gateway/commit/0c50a6a5a6f2d9354ce0293a697622bf3fb2674b))

## [1.0.3](https://github.com/maksym-nezhurin/gateway/compare/v1.0.2...v1.0.3) (2026-05-17)


### Bug Fixes

* **docker:** install devDependencies for tsc when NODE_ENV is production. ([07442c4](https://github.com/maksym-nezhurin/gateway/commit/07442c46de9802eccfc7c7d5814cf0161d851dfb))

## [1.0.2](https://github.com/maksym-nezhurin/gateway/compare/v1.0.1...v1.0.2) (2026-05-17)


### Bug Fixes

* add missing type definitions and update build process ([4addcb5](https://github.com/maksym-nezhurin/gateway/commit/4addcb5cd5bbb437bb8928f952bc261bf6d02f40))
* **ci:** use GITHUB_TOKEN for semantic-release instead of GH_PAT. ([06920d3](https://github.com/maksym-nezhurin/gateway/commit/06920d335b35518663105bfa0f6d71528cce0c2e))
* **ci:** use pnpm instead of npm ci in release workflow ([1775586](https://github.com/maksym-nezhurin/gateway/commit/1775586df5d63e9653577080f6067e00159cc0d2))

## [1.0.1](https://github.com/maksym-nezhurin/gateway/compare/v1.0.0...v1.0.1) (2025-05-25)


### Bug Fixes

* added a new car ([8debeb6](https://github.com/maksym-nezhurin/gateway/commit/8debeb6532cc876d07cca5b880fea54b06b1e54c))

# 1.0.0 (2025-05-25)


### Bug Fixes

* update node version for releases flow ([f4d483e](https://github.com/maksym-nezhurin/gateway/commit/f4d483ebadc089350de56a6f4860a0ef63088662))
* update release ([c59437d](https://github.com/maksym-nezhurin/gateway/commit/c59437d5a7a9ff9d059c96c0fecf3d2a3975ee3c))
* update release ([55ec3e3](https://github.com/maksym-nezhurin/gateway/commit/55ec3e376044ae0c7cf5a04dc6d1bcdc33c9b994))
* update release ([be2fdbf](https://github.com/maksym-nezhurin/gateway/commit/be2fdbf79c62b3a93fed61e091bf42a6f67f5d49))
* update release ([dfdf012](https://github.com/maksym-nezhurin/gateway/commit/dfdf012add577e47b6121ce3bbd156c2a41e8175))
* update release -new ([d53975b](https://github.com/maksym-nezhurin/gateway/commit/d53975bad792065bde23123b55345caa41caffd3))


### Features

* implement semantic releases ([963d63c](https://github.com/maksym-nezhurin/gateway/commit/963d63cbbcd34043f066b611e2bad575a0e8b604))
