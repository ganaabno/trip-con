import {
  createElement,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'

export type SupportedLanguage = 'en' | 'mn'

type TierValue = 'any' | 'economy' | 'standard' | 'premium'
type CategoryValue =
  | 'culture'
  | 'coastal'
  | 'adventure'
  | 'food'
  | 'wellness'
  | 'family'

type PlannerPromptInput = {
  destination: string
  tier: TierValue
  travelers: number
  budgetMnt: number
  startDate: string
  endDate: string
  interests: string[]
}

const languageStorageKey = 'tripcon-language'

const translations = {
  en: {
    brandTagline: 'Tailored tour concierge',
    navTours: 'Tours',
    navConcierge: 'Concierge',
    navSupport: 'Support',
    checking: 'Checking...',
    logIn: 'Log in',
    adminPanel: 'Admin panel',
    signOut: 'Sign out',
    buttonGoToChat: 'Go to chat',
    buttonPlanTrip: 'Plan a trip',
    buttonCompare: 'Compare',
    buttonCompared: 'Added',
    chatTitle: 'TripCon Concierge AI',
    chatSubtitle: 'Multi-chat planner with saved history',
    chatThinking: 'Thinking about your best options...',
    chatModeCloudSync: 'Cloud sync on',
    chatModeGuest: 'Guest local history',
    chatStatusThreadConnected: 'Thread connected',
    chatStatusDraftThread: 'Draft thread',
    chatButtonNewChat: 'New chat',
    chatRecentChats: 'Recent chats',
    chatButtonDelete: 'Delete',
    chatPreviewFallback: 'Start planning your next trip',
    chatSyncingConversations: 'Syncing your conversations...',
    chatLoadingHistory: 'Loading chat history...',
    chatLoadingRecommendations: 'Finding the best options for you',
    chatInputPlaceholder: 'Ask casually or refine by budget, dates, destination',
    chatMatchScore: 'Match score',
    chatInterested: 'Interested',
    chatBookTour: 'Book tour',
    chatSave: 'Save',
    chatSaved: 'Saved',
    chatHelpful: 'Helpful',
    chatNotRelevant: 'Not relevant',
    chatAskWhy: 'Ask why',
    chatErrorLoadThread: 'Could not load one chat thread. Try selecting it again.',
    chatErrorSyncFallback:
      'Could not sync account history. Showing local history for now.',
    chatErrorSessionExpired: 'Your session expired. Please log in and try again.',
    chatErrorThreadUnavailable:
      'This chat thread is no longer available for your account.',
    chatErrorServiceUnavailable:
      'I could not reach the recommendation service. Please try again in a few seconds.',
    chatSyncUnavailable:
      'Account chat sync is not available on this backend version. Using local history.',
    compareBarSelected: 'selected for compare',
    compareBarOpen: 'Open compare',
    compareBarClear: 'Clear',
    compareLimitReached: 'You can compare up to 4 tours at a time.',
    comparePageTitle: 'Tour compare workspace',
    comparePageSubtitle:
      'Review price, duration, and departure dates side by side before you book.',
    compareNeedMore: 'Select at least 2 tours to start comparing.',
    compareBrowseTours: 'Browse tours',
    compareMissingTours:
      'Some compared tours are no longer available and were skipped.',
    compareBestPrice: 'Best price',
    comparePricePerDay: 'Price per day',
    compareDuration: 'Duration',
    compareNextDeparture: 'Next departure',
    compareTrendScore: 'Trend score',
    compareRemove: 'Remove',
    compareLoadError: 'Could not load compare results right now.',
    alertNotifications: 'Alerts',
    alertNoItems: 'No alerts yet. Watch a tour to get updates.',
    alertMarkRead: 'Mark as read',
    alertLoadError: 'Could not load alerts right now.',
    alertWatchTour: 'Watch price',
    alertWatchLogin: 'Log in to create price and availability alerts.',
    alertWatchSuccess: 'Alert saved. We will notify you on updates.',
    chatPageWorkspaceLabel: 'Chat workspace',
    chatPageBackHome: 'Back to home',
    chatPageTripContext: 'Trip context',
    chatPagePlanSettings: 'Plan settings',
    chatPagePlanSettingsDescription:
      'Tune your destination, dates, and budget. Your full chat history is on the right.',
    fieldDestination: 'Destination',
    fieldBudgetMnt: 'Budget (MNT)',
    fieldStart: 'Start',
    fieldEnd: 'End',
    fieldTravelers: 'Travelers',
    fieldTier: 'Tier',
    fieldInterests: 'Interests',
    fieldDestinationPlaceholder: 'Tokyo, Phuket, Bali...',
    tierAny: 'Any',
    tierEconomy: 'Economy',
    tierStandard: 'Standard',
    tierPremium: 'Premium',
    chatPageSendContextToChat: 'Send context to chat',
    interestCoastal: 'coastal',
    interestCulture: 'culture',
    interestAdventure: 'adventure',
    interestFood: 'food',
    interestWellness: 'wellness',
    interestNature: 'nature',
    interestFamily: 'family',
    heroEyebrow: 'Trip planning with real agents',
    heroTitle: 'Find tours that fit your budget, dates, and travel style.',
    heroSubtitle:
      'TripCon blends smart recommendations with local agents. Share your budget and travel window, then get curated itineraries ready to book.',
    heroButtonStartPlanning: 'Start planning',
    heroButtonExploreDeals: 'Explore deals',
    heroResponseTimeLabel: 'Concierge response time',
    heroLiveAgents: 'Live agents',
    heroUnderFourMinutes: 'Under 4 minutes',
    heroResponseTimeNote:
      'Get human help to refine your itinerary or lock in a booking.',
    statCuratedTours: 'Curated tours',
    statPartnerCities: 'Partner cities',
    statLocalTripAgents: 'Local trip agents',
    quickSearchTitle: 'Quick search',
    quickSearchLiveAvailability: 'Live availability',
    quickSearchWhereTo: 'Where to?',
    quickSearchButton: 'Search tours',
    quickSearchAnyBudget: 'Any budget',
    quickSearchTierSuffix: 'tier',
    travelStylesEyebrow: 'Travel styles',
    travelStylesTitle: 'Trips designed around how you like to travel',
    travelStylesSubtitle:
      'Choose a style to get a tailored mix of hotels, guides, and local experiences.',
    categoryCultureTitle: 'Culture and Heritage',
    categoryCultureDescription: 'Museums, old towns, and local stories.',
    categoryCoastalTitle: 'Coastal Escapes',
    categoryCoastalDescription: 'Islands, harbors, and slow sunsets.',
    categoryAdventureTitle: 'Adventure Trails',
    categoryAdventureDescription: 'Hikes, climbs, and wild landscapes.',
    categoryFoodTitle: 'Food and Wine',
    categoryFoodDescription: 'Markets, tastings, and chef tables.',
    categoryWellnessTitle: 'Wellness Retreats',
    categoryWellnessDescription: 'Spa rituals and mindful mornings.',
    categoryFamilyTitle: 'Family Friendly',
    categoryFamilyDescription: 'Flexible pace and easy logistics.',
    featuredEyebrow: 'Featured tours',
    featuredTitle: 'Trips with the best balance of price and experience',
    featuredSubtitle:
      'Live tour cards from your PostgreSQL data, including images uploaded by admins.',
    featuredRefreshing: 'Refreshing...',
    featuredRefresh: 'Refresh tours',
    featuredLoadErrorPrefix: 'Could not load featured tours:',
    featuredFrom: 'From',
    featuredNext: 'Next',
    featuredDays: 'days',
    conciergeEyebrow: 'Trip concierge',
    conciergeTitle: 'Chat with a planner that matches your budget and dates',
    conciergeSubtitle:
      'Adjust your travel window and budget to see the recommendation engine update in real time.',
    travelerProfileTitle: 'Traveler profile',
    travelerProfileSmartMatch: 'Smart match',
    travelerBudgetPerPerson: 'Budget per person (MNT)',
    travelerCurrentBudget: 'Current budget:',
    travelerPerTraveler: 'per traveler',
    travelerPreferredDestination: 'Preferred destination',
    travelerDestinationPlaceholder: 'e.g. Seoul, Phuket, Tokyo',
    travelerStartDate: 'Start date',
    travelerEndDate: 'End date',
    travelerTravelers: 'Travelers',
    travelerBudgetTier: 'Budget tier',
    travelerPreferences: 'Preferences',
    tierAnyLabel: 'Any tier',
    popularPreferencesTitle: 'Popular with your preferences',
    popularPreferencesFallback:
      'Showing popular options while we refine your exact match.',
    popularPreferencesBestValuePrefix: 'Best value picks for',
    popularPreferencesAllStyles: 'all styles',
    popularPreferencesErrorPrefix: 'Could not load personalized picks:',
    howStep1Title: 'Share your budget and dates',
    howStep1Description:
      'Tell the concierge your travel window, budget, and pace.',
    howStep2Title: 'We match tours instantly',
    howStep2Description:
      'A smart ranking combines price, availability, and vibe.',
    howStep3Title: 'Book with a local agent',
    howStep3Description:
      'Lock in plans and chat with real partners on the ground.',
    finalCtaEyebrow: 'Ready to book',
    finalCtaTitle: 'Build a trip plan in under ten minutes.',
    finalCtaSubtitle:
      'TripCon agents match tours to your budget, dates, and travel preferences. Save the itinerary, chat, and book when you are ready.',
    finalCtaStartPlan: 'Start a plan',
    finalCtaTalkAgent: 'Talk to an agent',
    authAccountCenter: 'Account center',
    authBackHome: 'Back to home',
    authRestoringSession: 'Restoring your session...',
    authSignedIn: 'Signed in',
    authWelcomePrefix: 'Welcome,',
    authAdminAccessDescription:
      'Your account has admin access. You can open the admin panel and manage tours, users, and destinations.',
    authUserAccessDescription:
      'Your account has user access. You can continue browsing the public TripCon experience.',
    authOpenAdminPanel: 'Open admin panel',
    authGoToPublicApp: 'Go to public app',
    authRoles: 'Roles',
    authSignInCreateTitle: 'Sign in or create an account for TripCon',
    authRolesDescription:
      'Choose your role during signup. Accounts with the admin role can enter the admin panel, and user accounts stay on the public experience.',
    authUserRole: 'User role',
    authAdminRole: 'Admin role',
    authUserRoleDescription: 'Browse tours and use the assistant',
    authAdminRoleDescription: 'Open admin panel and manage data',
    authTabLogin: 'Log in',
    authTabSignup: 'Sign up',
    authWelcomeBack: 'Welcome back',
    authLoginDescription: 'Use your account credentials to continue.',
    authEmail: 'Email',
    authPassword: 'Password',
    authPasswordPlaceholder: 'Your password',
    authSubmitContinue: 'Continue',
    authCreateAccountTitle: 'Create account',
    authCreateAccountDescription: 'Pick a role and start using TripCon.',
    authDisplayName: 'Display name',
    authDisplayNamePlaceholder: 'Your name',
    authSignupPasswordPlaceholder: 'At least 8 characters',
    authRole: 'Role',
    authCreateAccountButton: 'Create account',
    authRoleUser: 'User',
    authRoleAdmin: 'Admin',
    authStatusWelcomeBackPrefix: 'Welcome back,',
    authStatusAccountCreatedPrefix: 'Account created for',
    authStatusSignInError: 'Could not sign in right now.',
    authStatusSignupError: 'Could not create your account yet.',
    footerBrandDescription:
      'A travel agency experience powered by smart recommendations and local partners.',
    footerCompany: 'Company',
    footerCompanyAbout: 'About TripCon',
    footerCompanyPartner: 'Partner with us',
    footerCompanyPress: 'Press and media',
    footerSupportTitle: 'Support',
    footerSupportHelp: 'Help center',
    footerSupportCancel: 'Cancellation policy',
    footerSupportSafety: 'Safety standards',
    footerGetInTouch: 'Get in touch',
    footerContactDescription:
      'Email us for custom itineraries and agent support.',
    footerContactSupport: 'Contact support',
    footerRights: 'All rights reserved.',
    footerPrivacy: 'Privacy',
    footerTerms: 'Terms',
    footerCookies: 'Cookies',
  },
  mn: {
    brandTagline: 'Таны аялалд тохирсон ухаалаг туслах',
    navTours: 'Аяллууд',
    navConcierge: 'Туслах',
    navSupport: 'Тусламж',
    checking: 'Шалгаж байна...',
    logIn: 'Нэвтрэх',
    adminPanel: 'Админ хэсэг',
    signOut: 'Гарах',
    buttonGoToChat: 'Чат руу орох',
    buttonPlanTrip: 'Аялал төлөвлөх',
    buttonCompare: 'Харьцуулах',
    buttonCompared: 'Нэмэгдсэн',
    chatTitle: 'TripCon Аяллын AI туслах',
    chatSubtitle: 'Хадгалагдсан түүхтэй олон чат төлөвлөгч',
    chatThinking: 'Танд хамгийн тохирох сонголтуудыг бодож байна...',
    chatModeCloudSync: 'Үүлэн синк идэвхтэй',
    chatModeGuest: 'Зочин локал түүх',
    chatStatusThreadConnected: 'Холбогдсон чат',
    chatStatusDraftThread: 'Ноорог чат',
    chatButtonNewChat: 'Шинэ чат',
    chatRecentChats: 'Сүүлийн чатууд',
    chatButtonDelete: 'Устгах',
    chatPreviewFallback: 'Дараагийн аяллаа төлөвлөж эхлээрэй',
    chatSyncingConversations: 'Таны чатын түүхийг синк хийж байна...',
    chatLoadingHistory: 'Чатын түүх ачаалж байна...',
    chatLoadingRecommendations: 'Танд хамгийн сайн сонголтуудыг хайж байна',
    chatInputPlaceholder: 'Энгийнээр асуух эсвэл төсөв, огноо, чиглэлээр нарийвчлаарай',
    chatMatchScore: 'Нийцлийн оноо',
    chatInterested: 'Сонирхож байна',
    chatBookTour: 'Аялал захиалах',
    chatSave: 'Хадгалах',
    chatSaved: 'Хадгалсан',
    chatHelpful: 'Тустай',
    chatNotRelevant: 'Тохирохгүй',
    chatAskWhy: 'Яагаад гэдгийг асуух',
    chatErrorLoadThread:
      'Нэг чатын түүхийг ачаалж чадсангүй. Дахин сонгоод оролдоно уу.',
    chatErrorSyncFallback:
      'Бүртгэлийн түүхийг синк хийж чадсангүй. Одоогоор локал түүхийг харуулж байна.',
    chatErrorSessionExpired:
      'Таны нэвтрэлтийн хугацаа дууссан байна. Дахин нэвтрээд оролдоно уу.',
    chatErrorThreadUnavailable:
      'Энэ чат таны бүртгэлд боломжгүй болсон байна.',
    chatErrorServiceUnavailable:
      'Зөвлөмжийн үйлчилгээтэй холбогдож чадсангүй. Хэдэн секундын дараа дахин оролдоно уу.',
    chatSyncUnavailable:
      'Энэ backend хувилбарт бүртгэлийн чат синк байхгүй байна. Локал түүх ашиглаж байна.',
    compareBarSelected: 'аялал харьцуулахад сонгогдсон',
    compareBarOpen: 'Харьцуулах хуудас',
    compareBarClear: 'Цэвэрлэх',
    compareLimitReached: 'Нэг удаад хамгийн ихдээ 4 аялал харьцуулна.',
    comparePageTitle: 'Аялал харьцуулах ажлын талбар',
    comparePageSubtitle:
      'Захиалахаасаа өмнө үнэ, хугацаа, гарах өдрийг зэрэгцүүлж харьцуулна.',
    compareNeedMore: 'Харьцуулахын тулд дор хаяж 2 аялал сонгоно уу.',
    compareBrowseTours: 'Аяллууд үзэх',
    compareMissingTours:
      'Зарим сонгосон аялал олдохгүй тул жагсаалтаас хасагдлаа.',
    compareBestPrice: 'Хамгийн боломжийн үнэ',
    comparePricePerDay: 'Өдрийн үнэ',
    compareDuration: 'Хугацаа',
    compareNextDeparture: 'Дараагийн гаралт',
    compareTrendScore: 'Тренд оноо',
    compareRemove: 'Хасах',
    compareLoadError: 'Харьцуулалтын мэдээлэл ачаалж чадсангүй.',
    alertNotifications: 'Мэдэгдэл',
    alertNoItems: 'Одоогоор мэдэгдэл алга. Аяллаа дагаж эхлээрэй.',
    alertMarkRead: 'Уншсанд тэмдэглэх',
    alertLoadError: 'Мэдэгдлийг ачаалж чадсангүй.',
    alertWatchTour: 'Үнийн мэдэгдэл',
    alertWatchLogin: 'Үнийн болон боломжийн мэдэгдэл авахын тулд нэвтэрнэ үү.',
    alertWatchSuccess: 'Мэдэгдэл хадгалагдлаа. Шинэчлэлт гармагц мэдэгдэнэ.',
    chatPageWorkspaceLabel: 'Чатын ажлын талбар',
    chatPageBackHome: 'Нүүр хуудас руу буцах',
    chatPageTripContext: 'Аяллын контекст',
    chatPagePlanSettings: 'Төлөвлөгөөний тохиргоо',
    chatPagePlanSettingsDescription:
      'Чиглэл, огноо, төсвөө тохируул. Бүх чатын түүх баруун талд харагдана.',
    fieldDestination: 'Чиглэл',
    fieldBudgetMnt: 'Төсөв (MNT)',
    fieldStart: 'Эхлэх',
    fieldEnd: 'Дуусах',
    fieldTravelers: 'Аялагчид',
    fieldTier: 'Түвшин',
    fieldInterests: 'Сонирхол',
    fieldDestinationPlaceholder: 'Токио, Пукет, Бали...',
    tierAny: 'Ямар ч',
    tierEconomy: 'Эдийн засаг',
    tierStandard: 'Стандарт',
    tierPremium: 'Премиум',
    chatPageSendContextToChat: 'Контекстийг чат руу илгээх',
    interestCoastal: 'далайн эрэг',
    interestCulture: 'соёл',
    interestAdventure: 'адал явдал',
    interestFood: 'хоол',
    interestWellness: 'амралт',
    interestNature: 'байгаль',
    interestFamily: 'гэр бүл',
    heroEyebrow: 'Жинхэнэ агенттай аяллын төлөвлөлт',
    heroTitle: 'Төсөв, огноо, аяллын хэв маягт чинь тохирсон аяллыг олоорой.',
    heroSubtitle:
      'TripCon нь ухаалаг зөвлөмжийг орон нутгийн агентуудтай хослуулна. Төсөв, аяллын хугацаагаа оруулаад шууд захиалахад бэлэн маршрут аваарай.',
    heroButtonStartPlanning: 'Төлөвлөж эхлэх',
    heroButtonExploreDeals: 'Саналтай аяллууд',
    heroResponseTimeLabel: 'Туслахын хариу өгөх хугацаа',
    heroLiveAgents: 'Шууд агент',
    heroUnderFourMinutes: '4 минутаас бага',
    heroResponseTimeNote:
      'Маршрутаа сайжруулах эсвэл захиалгаа баталгаажуулахад хүнээс тусламж аваарай.',
    statCuratedTours: 'Сонгомол аялал',
    statPartnerCities: 'Хамтрагч хот',
    statLocalTripAgents: 'Орон нутгийн агент',
    quickSearchTitle: 'Түргэн хайлт',
    quickSearchLiveAvailability: 'Шууд боломж',
    quickSearchWhereTo: 'Хаашаа явах вэ?',
    quickSearchButton: 'Аялал хайх',
    quickSearchAnyBudget: 'Ямар ч төсөв',
    quickSearchTierSuffix: 'түвшин',
    travelStylesEyebrow: 'Аяллын хэв маяг',
    travelStylesTitle: 'Таны аялдаг хэв маягт тохируулсан сонголтууд',
    travelStylesSubtitle:
      'Өөрт тохирох хэв маягаа сонгоод буудал, хөтөч, орон нутгийн туршлагын тэнцвэртэй багцыг аваарай.',
    categoryCultureTitle: 'Соёл ба өв',
    categoryCultureDescription: 'Музей, хуучин хот, орон нутгийн түүхүүд.',
    categoryCoastalTitle: 'Далайн эргийн аялал',
    categoryCoastalDescription: 'Арал, боомт, намуухан жаргалт орой.',
    categoryAdventureTitle: 'Адал явдлын маршрут',
    categoryAdventureDescription: 'Алхалт, авиралт, зэрлэг байгаль.',
    categoryFoodTitle: 'Хоол ба дарс',
    categoryFoodDescription: 'Зах, амталгаа, тогоочийн ширээ.',
    categoryWellnessTitle: 'Сэргээх амралт',
    categoryWellnessDescription: 'Спа, тайван өглөөний хөтөлбөр.',
    categoryFamilyTitle: 'Гэр бүлд ээлтэй',
    categoryFamilyDescription: 'Уян хатан хуваарь, хялбар логистик.',
    featuredEyebrow: 'Онцлох аяллууд',
    featuredTitle: 'Үнэ ба туршлагын хамгийн сайн тэнцвэртэй аяллууд',
    featuredSubtitle:
      'PostgreSQL өгөгдлөөс шууд ачаалж, админы оруулсан зургуудтайгаар харуулна.',
    featuredRefreshing: 'Шинэчилж байна...',
    featuredRefresh: 'Аяллуудыг шинэчлэх',
    featuredLoadErrorPrefix: 'Онцлох аяллыг ачаалж чадсангүй:',
    featuredFrom: 'Үнэ',
    featuredNext: 'Дараагийн',
    featuredDays: 'хоног',
    conciergeEyebrow: 'Аяллын туслах',
    conciergeTitle: 'Төсөв, огноонд тань тохирох төлөвлөгчтэй чатлаарай',
    conciergeSubtitle:
      'Огноо, төсвөө өөрчлөхөд зөвлөмжийн хөдөлгүүр бодитоор шинэчлэгдэнэ.',
    travelerProfileTitle: 'Аялагчийн профайл',
    travelerProfileSmartMatch: 'Ухаалаг тохируулга',
    travelerBudgetPerPerson: 'Нэг хүний төсөв (MNT)',
    travelerCurrentBudget: 'Одоогийн төсөв:',
    travelerPerTraveler: 'нэг аялагчид',
    travelerPreferredDestination: 'Сонгосон чиглэл',
    travelerDestinationPlaceholder: 'ж: Сөүл, Пукет, Токио',
    travelerStartDate: 'Эхлэх огноо',
    travelerEndDate: 'Дуусах огноо',
    travelerTravelers: 'Аялагчид',
    travelerBudgetTier: 'Төсвийн түвшин',
    travelerPreferences: 'Сонирхлууд',
    tierAnyLabel: 'Ямар ч түвшин',
    popularPreferencesTitle: 'Таны сонирхолд нийцсэн алдартай сонголт',
    popularPreferencesFallback:
      'Яг тохирох хувилбарыг нарийвчлах хооронд алдартай сонголтуудыг харуулж байна.',
    popularPreferencesBestValuePrefix: 'Хамгийн боломжийн сонголт:',
    popularPreferencesAllStyles: 'бүх хэв маяг',
    popularPreferencesErrorPrefix: 'Хувийн санал ачаалж чадсангүй:',
    howStep1Title: 'Төсөв, огноогоо оруулах',
    howStep1Description:
      'Аяллын хугацаа, төсөв, хүссэн хэмнэлээ туслахад хэлээрэй.',
    howStep2Title: 'Бид шууд тохирох аяллыг санал болгоно',
    howStep2Description:
      'Ухаалаг эрэмбэ нь үнэ, боломжит өдөр, хэв маягийг нэгтгэнэ.',
    howStep3Title: 'Орон нутгийн агенттай захиалах',
    howStep3Description:
      'Төлөвлөгөөг баталгаажуулж, газар дээрх түншүүдтэй чатлаарай.',
    finalCtaEyebrow: 'Захиалахад бэлэн үү',
    finalCtaTitle: '10 минутын дотор аяллын төлөвлөгөөгөө бүрдүүлээрэй.',
    finalCtaSubtitle:
      'TripCon агентууд таны төсөв, огноо, сонирхолд тулгуурлан аяллыг тааруулна. Маршрутаа хадгалаад, чатлаад, бэлэн үедээ захиалаарай.',
    finalCtaStartPlan: 'Төлөвлөгөө эхлүүлэх',
    finalCtaTalkAgent: 'Агенттай холбогдох',
    authAccountCenter: 'Бүртгэлийн төв',
    authBackHome: 'Нүүр хуудас руу буцах',
    authRestoringSession: 'Таны сессийг сэргээж байна...',
    authSignedIn: 'Нэвтэрсэн',
    authWelcomePrefix: 'Тавтай морил,',
    authAdminAccessDescription:
      'Таны бүртгэл админ эрхтэй. Админ хэсэгт орж аялал, хэрэглэгч, чиглэлийг удирдах боломжтой.',
    authUserAccessDescription:
      'Таны бүртгэл хэрэглэгчийн эрхтэй. Та TripCon-ийн нийтийн хувилбарыг үргэлжлүүлэн ашиглаж болно.',
    authOpenAdminPanel: 'Админ хэсгийг нээх',
    authGoToPublicApp: 'Нийтийн апп руу орох',
    authRoles: 'Эрхүүд',
    authSignInCreateTitle: 'TripCon-д нэвтрэх эсвэл бүртгэл үүсгэх',
    authRolesDescription:
      'Бүртгүүлэхдээ эрхээ сонгоно уу. Админ эрхтэй бүртгэл админ хэсэгт орно, хэрэглэгч эрхтэй бүртгэл нийтийн хувилбарт үлдэнэ.',
    authUserRole: 'Хэрэглэгч эрх',
    authAdminRole: 'Админ эрх',
    authUserRoleDescription: 'Аяллууд үзэж туслах ашиглах',
    authAdminRoleDescription: 'Админ хэсэгт орж өгөгдөл удирдах',
    authTabLogin: 'Нэвтрэх',
    authTabSignup: 'Бүртгүүлэх',
    authWelcomeBack: 'Эргэн тавтай морил',
    authLoginDescription: 'Бүртгэлийн мэдээллээрээ үргэлжлүүлнэ үү.',
    authEmail: 'И-мэйл',
    authPassword: 'Нууц үг',
    authPasswordPlaceholder: 'Таны нууц үг',
    authSubmitContinue: 'Үргэлжлүүлэх',
    authCreateAccountTitle: 'Бүртгэл үүсгэх',
    authCreateAccountDescription: 'Эрхээ сонгоод TripCon-ийг ашиглаж эхлээрэй.',
    authDisplayName: 'Харагдах нэр',
    authDisplayNamePlaceholder: 'Таны нэр',
    authSignupPasswordPlaceholder: 'Дор хаяж 8 тэмдэгт',
    authRole: 'Эрх',
    authCreateAccountButton: 'Бүртгэл үүсгэх',
    authRoleUser: 'Хэрэглэгч',
    authRoleAdmin: 'Админ',
    authStatusWelcomeBackPrefix: 'Эргэн тавтай морил,',
    authStatusAccountCreatedPrefix: 'Бүртгэл үүслээ:',
    authStatusSignInError: 'Одоогоор нэвтрэх боломжгүй байна.',
    authStatusSignupError: 'Одоогоор бүртгэл үүсгэж чадсангүй.',
    footerBrandDescription:
      'Ухаалаг зөвлөмж болон орон нутгийн түншүүдээр дэмжигдсэн аяллын агентлагийн туршлага.',
    footerCompany: 'Компани',
    footerCompanyAbout: 'TripCon-ийн тухай',
    footerCompanyPartner: 'Хамтран ажиллах',
    footerCompanyPress: 'Хэвлэл мэдээлэл',
    footerSupportTitle: 'Тусламж',
    footerSupportHelp: 'Тусламжийн төв',
    footerSupportCancel: 'Цуцлалтын бодлого',
    footerSupportSafety: 'Аюулгүй байдлын стандарт',
    footerGetInTouch: 'Холбоо барих',
    footerContactDescription:
      'Тусгай маршрут болон агентын дэмжлэг авахын тулд бидэнд и-мэйл илгээгээрэй.',
    footerContactSupport: 'Тусламжтай холбогдох',
    footerRights: 'Бүх эрх хуулиар хамгаалагдсан.',
    footerPrivacy: 'Нууцлал',
    footerTerms: 'Нөхцөл',
    footerCookies: 'Күүки',
  },
} as const

const chatQuickPromptsByLanguage: Record<SupportedLanguage, string[]> = {
  en: [
    'Hello! Can you help me plan a trip?',
    'What are the most popular tours right now?',
    'I have 5 days vacation, where can I go?',
    'Show me the cheapest international tours from Mongolia.',
  ],
  mn: [
    'Сайн байна уу? Аялал төлөвлөхөд туслаач.',
    'Одоо хамгийн алдартай аяллуудыг харуулаач.',
    'Надад 5 хоногийн амралт байна, хаашаа явж болох вэ?',
    'Монголоос гарах хамгийн хямд аяллуудыг харуулаач.',
  ],
}

const welcomeAssistantMessageByLanguage: Record<SupportedLanguage, string> = {
  en: "Hi, I'm TripCon AI. Keep multiple travel chats here and refine each plan over time.",
  mn: 'Сайн байна уу, би TripCon AI. Олон чатыг хадгалж, аяллын төлөвлөгөөгөө алхам алхмаар сайжруулаарай.',
}

const welcomeSuggestionsByLanguage: Record<SupportedLanguage, string[]> = {
  en: [
    'Show me popular tours',
    'My budget is 3,000,000 MNT',
    'I can travel for 5 days',
  ],
  mn: [
    'Алдартай аяллуудыг харуул',
    'Миний төсөв 3,000,000 MNT',
    'Би 5 хоног аялж чадна',
  ],
}

const tierLabelByLanguage: Record<SupportedLanguage, Record<TierValue, string>> = {
  en: {
    any: 'any tier',
    economy: 'economy tier',
    standard: 'standard tier',
    premium: 'premium tier',
  },
  mn: {
    any: 'ямар ч түвшинтэй',
    economy: 'эдийн засгийн түвшний',
    standard: 'стандарт түвшний',
    premium: 'премиум түвшний',
  },
}

const getInitialLanguage = (): SupportedLanguage => {
  if (typeof window === 'undefined') {
    return 'en'
  }

  const stored = window.localStorage.getItem(languageStorageKey)
  if (stored === 'en' || stored === 'mn') {
    return stored
  }

  const browserLanguage = window.navigator.language.toLowerCase()
  return browserLanguage.startsWith('mn') ? 'mn' : 'en'
}

export type TranslationKey = keyof (typeof translations)['en']

type I18nContextValue = {
  language: SupportedLanguage
  setLanguage: (language: SupportedLanguage) => void
  toggleLanguage: () => void
  t: (key: TranslationKey) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguage] = useState<SupportedLanguage>(getInitialLanguage)

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    window.localStorage.setItem(languageStorageKey, language)
  }, [language])

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage: () => setLanguage((current) => (current === 'en' ? 'mn' : 'en')),
      t: (key) => translations[language][key] ?? translations.en[key],
    }),
    [language],
  )

  return createElement(I18nContext.Provider, { value }, children)
}

export const useI18n = () => {
  const context = useContext(I18nContext)

  if (!context) {
    throw new Error('useI18n must be used inside I18nProvider')
  }

  return context
}

export const getChatQuickPrompts = (language: SupportedLanguage) =>
  chatQuickPromptsByLanguage[language]

export const getWelcomeAssistantMessage = (language: SupportedLanguage) =>
  welcomeAssistantMessageByLanguage[language]

export const getWelcomeSuggestions = (language: SupportedLanguage) =>
  welcomeSuggestionsByLanguage[language]

export const buildAskWhyPrompt = (
  language: SupportedLanguage,
  tourTitle: string,
) =>
  language === 'mn'
    ? `${tourTitle} миний аяллын төлөвлөгөөнд яагаад тохирох вэ?`
    : `Why is ${tourTitle} a good fit for my travel plan?`

export const buildPlannerContextPrompt = (
  language: SupportedLanguage,
  input: PlannerPromptInput,
) => {
  const normalizedDestination = input.destination.trim()
  const destinationText = normalizedDestination
    ? language === 'mn'
      ? `${normalizedDestination} рүү`
      : `to ${normalizedDestination}`
    : language === 'mn'
      ? 'үнэ боломжтой чиглэл рүү'
      : 'to a value destination'

  const tierText = tierLabelByLanguage[language][input.tier]
  const tagsText = input.interests.length
    ? input.interests.slice(0, 4).join(', ')
    : language === 'mn'
      ? 'тэнцвэртэй'
      : 'balanced'
  const travelerSuffix = input.travelers > 1 ? 's' : ''

  if (language === 'mn') {
    return `Төлөвлөгөөг үргэлжлүүлье: ${input.travelers} аялагчид зориулсан ${tierText} аяллыг ${destinationText} хайж өгөөч. Миний төсөв ойролцоогоор ${input.budgetMnt.toLocaleString()} MNT, огноо ${input.startDate} - ${input.endDate}, сонирхол ${tagsText}.`
  }

  return `Continue planning: find ${tierText} tours ${destinationText} for ${input.travelers} traveler${travelerSuffix}. Budget is around ${input.budgetMnt.toLocaleString()} MNT, dates are ${input.startDate} to ${input.endDate}, and interests are ${tagsText}.`
}

export const getHeroStats = (language: SupportedLanguage) => {
  const locale = translations[language]

  return [
    { label: locale.statCuratedTours, value: '120+' },
    { label: locale.statPartnerCities, value: '52' },
    { label: locale.statLocalTripAgents, value: '38' },
  ]
}

export const formatTravelerCount = (
  language: SupportedLanguage,
  count: number,
) => {
  if (language === 'mn') {
    return `${count} аялагч`
  }

  return `${count} traveler${count > 1 ? 's' : ''}`
}

export const formatTierForQuickSearch = (
  language: SupportedLanguage,
  tier: TierValue,
) => {
  const locale = translations[language]

  if (tier === 'any') {
    return locale.quickSearchAnyBudget
  }

  const tierWord =
    tier === 'economy'
      ? locale.tierEconomy
      : tier === 'standard'
        ? locale.tierStandard
        : locale.tierPremium

  return `${tierWord} ${locale.quickSearchTierSuffix}`
}

export const formatTierForTravelerProfile = (
  language: SupportedLanguage,
  tier: TierValue,
) => {
  const locale = translations[language]

  if (tier === 'any') {
    return locale.tierAnyLabel
  }

  if (tier === 'economy') {
    return locale.tierEconomy
  }

  if (tier === 'standard') {
    return locale.tierStandard
  }

  return locale.tierPremium
}

export const getCategoryCopy = (
  language: SupportedLanguage,
  key: CategoryValue,
) => {
  const locale = translations[language]

  if (key === 'culture') {
    return {
      label: locale.categoryCultureTitle,
      description: locale.categoryCultureDescription,
    }
  }

  if (key === 'coastal') {
    return {
      label: locale.categoryCoastalTitle,
      description: locale.categoryCoastalDescription,
    }
  }

  if (key === 'adventure') {
    return {
      label: locale.categoryAdventureTitle,
      description: locale.categoryAdventureDescription,
    }
  }

  if (key === 'food') {
    return {
      label: locale.categoryFoodTitle,
      description: locale.categoryFoodDescription,
    }
  }

  if (key === 'wellness') {
    return {
      label: locale.categoryWellnessTitle,
      description: locale.categoryWellnessDescription,
    }
  }

  return {
    label: locale.categoryFamilyTitle,
    description: locale.categoryFamilyDescription,
  }
}

export const getHowItWorksCopy = (language: SupportedLanguage) => {
  const locale = translations[language]

  return [
    {
      title: locale.howStep1Title,
      description: locale.howStep1Description,
    },
    {
      title: locale.howStep2Title,
      description: locale.howStep2Description,
    },
    {
      title: locale.howStep3Title,
      description: locale.howStep3Description,
    },
  ]
}
