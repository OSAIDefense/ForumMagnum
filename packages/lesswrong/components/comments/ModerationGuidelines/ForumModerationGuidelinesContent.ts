import {frontpageGuidelinesLW, defaultGuidelinesLW} from './LWModerationGuidelinesContent'
import { lessWrongCommunityContentSetting, type ForumTypeString } from '@/lib/instanceSettings'

// LessWrong's own commenting norms; other sites show only authors' guidelines
export const getFrontpageGuidelines = (forumType: ForumTypeString) => lessWrongCommunityContentSetting.get(forumType) ? frontpageGuidelinesLW : ""
export const getDefaultGuidelines = (forumType: ForumTypeString) => lessWrongCommunityContentSetting.get(forumType) ? defaultGuidelinesLW : ""
