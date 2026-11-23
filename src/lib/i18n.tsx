import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Language = "en" | "fr" | "rw";

const dictionaries = {
  en: {
    installApp: "Install app", installComputer: "Install on your computer", installedApp: "Installed", openPublished: "Open published app", installOnline: "Internet is required for messages and calls. Installation is available in the published app, not the editor preview.",
    acceptCall: "Accept", declineCall: "Decline", endCall: "End call", videoCall: "Video call", voiceCall: "Voice call", incomingCall: "Incoming call", ringingCall: "Ringing…", connectingCall: "Connecting…",
    unfollow: "Unfollow", back: "Back", message: "Message", block: "Block",
    activity: "Activity", all: "All", unread: "Unread", read: "Read", markRead: "Mark as read", markAllRead: "Mark all as read", noActivity: "You're all caught up.", startedFollowing: "started following you.", likedReel: "liked your reel.", commentedReel: "commented on your reel.", viewReel: "View reel", likes: "Likes", follow: "Follow", people: "People", searchPeople: "Search people", noPeople: "No people yet.", actionFailed: "Couldn't save this change. Please try again.", loading: "Loading…", retry: "Try again", hidden: "Hidden", liked: "Liked", forYou: "For you", savedReels: "Saved", loadMore: "Load more", saveReel: "Save reel", unsaveReel: "Remove from saved", share: "Share", linkCopied: "Link copied", mute: "Mute", unmute: "Unmute", play: "Play", pause: "Pause", hide: "Hide", restore: "Restore", newReel: "New reel", chooseMedia: "Choose photo or video", uploadLimit: "Choose an image or video smaller than 100 MB.", reelPublished: "Reel published", posts: "Posts", noMatchingReels: "No reels in this view yet.", sendComment: "Send comment", deleteReel: "Delete reel", deleteConfirm: "Delete this reel?", reelUnavailable: "This reel is no longer available.",
    chats: "Chats", reels: "Reels", stories: "Updates", channels: "Channels", calls: "Calls",
    contacts: "Contacts", saved: "Saved", ai: "AI", search: "Search conversations", newChat: "New conversation",
    profile: "Profile", settings: "Settings", account: "Your account", language: "Language", logout: "Log out", logoutTitle: "Log out of Vuga Rwanda?",
    logoutBody: "You can sign back in anytime. Your messages will remain safely stored.", cancel: "Cancel",
    followers: "Followers", following: "Following", about: "About", phone: "Phone number", username: "Username",
    save: "Save changes", photo: "Change photo", welcome: "Welcome back", create: "Create your account",
    signInHint: "Use your username, email or phone number.", signUpHint: "Pick a username your contacts can find.",
    signIn: "Sign in", createAccount: "Create account", google: "Continue with Google", phoneOptional: "Phone number (optional)",
    shareReel: "Share a reel", caption: "Write a caption…", publish: "Publish", comments: "Comments",
    noReels: "No reels yet. Share the first photo or video.", online: "online", lastSeen: "last seen",
    media: "Media", links: "Links", docs: "Docs", members: "Members", contactInfo: "Contact info",
    editProfile: "Edit profile", notAdded: "Not added", privacy: "Privacy", lastSeenPrivacy: "Last seen and online", lastSeenPrivacyHint: "Let contacts see when you were last active.",
    readReceipts: "Read receipts", readReceiptsHint: "Let contacts know when you have read messages.", privacySaved: "Privacy setting saved",
    notifications: "Notifications", desktopAlerts: "Desktop alerts", alertsOn: "Alerts are allowed on this device.", alertsOff: "Turn on alerts for new messages.", enabled: "Enabled", enable: "Enable",
    messageSounds: "Message sounds", messageSoundsHint: "Play a sound when a new message arrives.", appearance: "Appearance", theme: "Dark mode", darkMode: "Using the dark conversation theme.", lightMode: "Using the light conversation theme.", languageHint: "Choose the language used in the app.",
    blockedContacts: "Blocked contacts", noBlockedContacts: "You have no blocked contacts.", unknownUser: "Unknown user", unblock: "Unblock", unblocked: "Contact unblocked",
  },
  fr: {
    installApp: "Installer l’application", installComputer: "Installer sur votre ordinateur", installedApp: "Installée", openPublished: "Ouvrir l’application publiée", installOnline: "Internet est requis pour les messages et appels. L’installation est disponible dans l’application publiée, pas dans l’aperçu de l’éditeur.",
    acceptCall: "Accepter", declineCall: "Refuser", endCall: "Terminer", videoCall: "Appel vidéo", voiceCall: "Appel vocal", incomingCall: "Appel entrant", ringingCall: "Sonnerie…", connectingCall: "Connexion…",
    unfollow: "Se désabonner", back: "Retour", message: "Message", block: "Bloquer",
    activity: "Activité", all: "Tout", unread: "Non lu", read: "Lu", markRead: "Marquer comme lu", markAllRead: "Tout marquer comme lu", noActivity: "Vous êtes à jour.", startedFollowing: "a commencé à vous suivre.", likedReel: "a aimé votre reel.", commentedReel: "a commenté votre reel.", viewReel: "Voir le reel", likes: "J’aime", follow: "Suivre", people: "Personnes", searchPeople: "Rechercher une personne", noPeople: "Personne pour le moment.", actionFailed: "Impossible d’enregistrer. Réessayez.", loading: "Chargement…", retry: "Réessayer", hidden: "Masqués", liked: "Aimés", forYou: "Pour vous", savedReels: "Enregistrés", loadMore: "Voir plus", saveReel: "Enregistrer le reel", unsaveReel: "Retirer des enregistrements", share: "Partager", linkCopied: "Lien copié", mute: "Couper le son", unmute: "Activer le son", play: "Lire", pause: "Pause", hide: "Masquer", restore: "Afficher", newReel: "Nouveau reel", chooseMedia: "Choisir une photo ou vidéo", uploadLimit: "Choisissez une image ou vidéo de moins de 100 Mo.", reelPublished: "Reel publié", posts: "Publications", noMatchingReels: "Aucun reel dans cette vue.", sendComment: "Envoyer le commentaire", deleteReel: "Supprimer le reel", deleteConfirm: "Supprimer ce reel ?", reelUnavailable: "Ce reel n’est plus disponible.",
    chats: "Discussions", reels: "Reels", stories: "Actus", channels: "Chaînes", calls: "Appels",
    contacts: "Contacts", saved: "Enregistrés", ai: "IA", search: "Rechercher", newChat: "Nouvelle discussion",
    profile: "Profil", settings: "Paramètres", account: "Votre compte", language: "Langue", logout: "Déconnexion", logoutTitle: "Se déconnecter de Vuga Rwanda ?",
    logoutBody: "Vous pourrez vous reconnecter à tout moment. Vos messages resteront enregistrés.", cancel: "Annuler",
    followers: "Abonnés", following: "Abonnements", about: "À propos", phone: "Numéro de téléphone", username: "Nom d’utilisateur",
    save: "Enregistrer", photo: "Changer la photo", welcome: "Bon retour", create: "Créer votre compte",
    signInHint: "Utilisez votre nom d’utilisateur, e-mail ou téléphone.", signUpHint: "Choisissez un nom d’utilisateur facile à trouver.",
    signIn: "Se connecter", createAccount: "Créer le compte", google: "Continuer avec Google", phoneOptional: "Téléphone (facultatif)",
    shareReel: "Partager un reel", caption: "Écrire une légende…", publish: "Publier", comments: "Commentaires",
    noReels: "Aucun reel. Partagez la première photo ou vidéo.", online: "en ligne", lastSeen: "vu",
    media: "Médias", links: "Liens", docs: "Documents", members: "Membres", contactInfo: "Infos du contact",
    editProfile: "Modifier le profil", notAdded: "Non ajouté", privacy: "Confidentialité", lastSeenPrivacy: "Vu à et en ligne", lastSeenPrivacyHint: "Autoriser vos contacts à voir votre dernière activité.",
    readReceipts: "Confirmations de lecture", readReceiptsHint: "Indiquer aux contacts que vous avez lu leurs messages.", privacySaved: "Paramètre enregistré",
    notifications: "Notifications", desktopAlerts: "Alertes sur l’appareil", alertsOn: "Les alertes sont autorisées.", alertsOff: "Activez les alertes pour les nouveaux messages.", enabled: "Activées", enable: "Activer",
    messageSounds: "Sons des messages", messageSoundsHint: "Jouer un son à la réception d’un message.", appearance: "Apparence", theme: "Mode sombre", darkMode: "Le thème sombre est actif.", lightMode: "Le thème clair est actif.", languageHint: "Choisissez la langue de l’application.",
    blockedContacts: "Contacts bloqués", noBlockedContacts: "Aucun contact bloqué.", unknownUser: "Utilisateur inconnu", unblock: "Débloquer", unblocked: "Contact débloqué",
  },
  rw: {
    installApp: "Shyiramo porogaramu", installComputer: "Shyira porogaramu kuri mudasobwa", installedApp: "Yashyizwemo", openPublished: "Fungura porogaramu yatangajwe", installOnline: "Murandasi irakenewe mu butumwa no guhamagara. Ushobora gushyiramo porogaramu yatangajwe, si muri iyi preview.",
    acceptCall: "Kwitaba", declineCall: "Kwanga", endCall: "Soza ihamagara", videoCall: "Hamagara kuri videwo", voiceCall: "Hamagara mu ijwi", incomingCall: "Ihamagara ryinjiye", ringingCall: "Birahamagara…", connectingCall: "Birahuza…",
    unfollow: "Reka gukurikira", back: "Subira inyuma", message: "Ubutumwa", block: "Hagarika",
    activity: "Ibikorwa", all: "Byose", unread: "Bitarasomwa", read: "Byasomwe", markRead: "Emeza ko wasomye", markAllRead: "Emeza ko byose byasomwe", noActivity: "Nta bikorwa bishya bihari.", startedFollowing: "yatangiye kugukurikira.", likedReel: "yakunze reel yawe.", commentedReel: "yatanze igitekerezo kuri reel yawe.", viewReel: "Reba reel", likes: "Ibikunzwe", follow: "Kurikira", people: "Abantu", searchPeople: "Shakisha abantu", noPeople: "Nta bantu barimo.", actionFailed: "Ntibyabitswe. Ongera ugerageze.", loading: "Birimo gutegurwa…", retry: "Ongera ugerageze", hidden: "Ibihishwe", liked: "Ibyo nakunze", forYou: "Ibyaguhitiyemo", savedReels: "Byabitswe", loadMore: "Reba ibindi", saveReel: "Bika reel", unsaveReel: "Kura muri byabitswe", share: "Sangiza", linkCopied: "Umuyoboro wakoporowe", mute: "Zimya ijwi", unmute: "Fungura ijwi", play: "Kina", pause: "Hagarika", hide: "Hisha", restore: "Garura", newReel: "Reel nshya", chooseMedia: "Hitamo ifoto cyangwa videwo", uploadLimit: "Hitamo ifoto cyangwa videwo iri munsi ya 100 MB.", reelPublished: "Reel yoherejwe", posts: "Ibyoherejwe", noMatchingReels: "Nta reels zirimo hano.", sendComment: "Ohereza igitekerezo", deleteReel: "Siba reel", deleteConfirm: "Usibe iyi reel?", reelUnavailable: "Iyi reel ntikiboneka.",
    chats: "Ubutumwa", reels: "Reels", stories: "Amakuru", channels: "Imiyoboro", calls: "Ihamagara",
    contacts: "Abo uzi", saved: "Byabitswe", ai: "AI", search: "Shakisha ibiganiro", newChat: "Ikiganiro gishya",
    profile: "Umwirondoro", settings: "Igenamiterere", account: "Konti yawe", language: "Ururimi", logout: "Sohoka", logoutTitle: "Gusohoka muri Vuga Rwanda?",
    logoutBody: "Ushobora kongera kwinjira igihe icyo ari cyo cyose. Ubutumwa bwawe burabikwa neza.", cancel: "Hagarika",
    followers: "Abagukurikira", following: "Abo ukurikira", about: "Ibyerekeye", phone: "Nimero ya telefoni", username: "Izina ukoresha",
    save: "Bika impinduka", photo: "Hindura ifoto", welcome: "Murakaza neza", create: "Fungura konti",
    signInHint: "Koresha izina, imeyili cyangwa telefoni.", signUpHint: "Hitamo izina abandi bazagushakiraho.",
    signIn: "Injira", createAccount: "Fungura konti", google: "Komeza na Google", phoneOptional: "Telefoni (si ngombwa)",
    shareReel: "Sangiza reel", caption: "Andika ibisobanuro…", publish: "Ohereza", comments: "Ibitekerezo",
    noReels: "Nta reels zirimo. Sangiza ifoto cyangwa videwo ya mbere.", online: "ari kuri murandasi", lastSeen: "aheruka kuboneka",
    media: "Amafoto", links: "Imiyoboro", docs: "Inyandiko", members: "Abanyamuryango", contactInfo: "Amakuru y’uwo muvugana",
    editProfile: "Hindura umwirondoro", notAdded: "Ntiyashyizwemo", privacy: "Ubuzima bwite", lastSeenPrivacy: "Igihe uheruka kuboneka", lastSeenPrivacyHint: "Emerera abo muvugana kubona igihe uheruka kuboneka.",
    readReceipts: "Icyemezo cyo gusoma", readReceiptsHint: "Menyesha abandi ko wasomye ubutumwa.", privacySaved: "Igenamiterere ryabitswe",
    notifications: "Imenyesha", desktopAlerts: "Imenyesha kuri iki gikoresho", alertsOn: "Imenyesha ziremewe.", alertsOff: "Fungura imenyesha z’ubutumwa bushya.", enabled: "Birakora", enable: "Fungura",
    messageSounds: "Ijwi ry’ubutumwa", messageSoundsHint: "Vuza ijwi iyo ubutumwa bushya buje.", appearance: "Imigaragarire", theme: "Uburyo bwijimye", darkMode: "Ukoresha imigaragarire yijimye.", lightMode: "Ukoresha imigaragarire yera.", languageHint: "Hitamo ururimi rwa porogaramu.",
    blockedContacts: "Abo wahagaritse", noBlockedContacts: "Nta muntu wahagaritse.", unknownUser: "Utazwi", unblock: "Mufungure", unblocked: "Uwo muntu yafunguwe",
  },
} as const;

type TranslationKey = keyof typeof dictionaries.en;
type I18nValue = { language: Language; setLanguage: (language: Language) => void; t: (key: TranslationKey) => string };
const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("rw");
  useEffect(() => {
    const stored = window.localStorage.getItem("pulse-language");
    if (stored === "en" || stored === "fr" || stored === "rw") setLanguageState(stored);
    document.documentElement.lang = stored === "en" || stored === "fr" ? stored : "rw";
  }, []);
  function setLanguage(next: Language) {
    setLanguageState(next);
    window.localStorage.setItem("pulse-language", next);
    document.documentElement.lang = next;
  }
  const value = useMemo(() => ({ language, setLanguage, t: (key: TranslationKey) => dictionaries[language][key] }), [language]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  // Fall back to Kinyarwanda instead of crashing (e.g. during hot reload or before the provider mounts).
  if (!value) return { language: "rw" as Language, setLanguage: () => {}, t: (key: TranslationKey) => dictionaries.rw[key] };
  return value;
}