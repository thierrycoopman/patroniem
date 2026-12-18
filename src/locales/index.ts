// The locale catalogue. Every string a person reads comes from here, so another language only
// needs a second set of these files. Catalogue files are plain data and functions without imports:
// Node runs the server, the workshop library and the tests on them directly.
export { login, loginMail, users } from './nl/login.ts'
export { common } from './nl/common.ts'
export { site } from './nl/site.ts'
export { family } from './nl/family.ts'
export { discoveries } from './nl/discoveries.ts'
export { validationText } from './nl/validation.ts'
export { admin } from './nl/admin.ts'
export { adminSite } from './nl/adminSite.ts'
export { guide } from './nl/guide.ts'
export { server } from './nl/server.ts'
export { workshop, formatWorkshopDiagnostic, formatWorkshopError } from './nl/workshop.ts'

export const locale = 'nl-BE'
