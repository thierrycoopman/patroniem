// The locale catalogue. Every string a person reads comes from here, so another language only
// needs a second set of these files. Catalogue files are plain data and functions without imports:
// Node runs the server, the workshop library and the tests on them directly.
import { login, loginMail, users } from './nl/login.ts'
import { common } from './nl/common.ts'
import { site } from './nl/site.ts'
import { family } from './nl/family.ts'
import { admin } from './nl/admin.ts'
import { adminSite } from './nl/adminSite.ts'
import { guide } from './nl/guide.ts'
import { server } from './nl/server.ts'
import { workshop } from '../workshop/nl.ts'

export const locale = 'nl-BE'
export const t = { login, loginMail, users, common, site, family, admin, adminSite, guide, server, workshop }
