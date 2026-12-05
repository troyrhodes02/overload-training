/**
 * Shareable Progress Cards words (Pitch 28 design §3), one source for the web
 * and the iPhone. The words drawn ON a card live in `content.ts`.
 */
export const CARD_COPY = {
  shareAchievement: "Share achievement",
  shareAchievementHint: "Makes an image of this goal to share",
  shareSet: "Share a set",
  shareSetHint: "Makes an image of one set to share",
  composerTitle: "Progress card",
  pickerTitle: "Choose a set",
  pickerIntro: "Pick the set for your card. Only that set is shown.",
  styleLabel: "Style",
  styles: { dark: "Dark", light: "Light", photo: "Photo" },
  showOnCard: "Show on card",
  switches: {
    date: "Date",
    achieved: "The set that reached it",
    displayName: "Display name",
    username: "Username",
    branding: "Overload branding",
  },
  identityMissing:
    "Add a display name or username in your profile to put it on a card.",
  exportNote:
    "Only what's on the card is in the image. Once shared, it can't be taken back.",
  share: "Share",
  download: "Download image",
  webShare: "Share…",
  choosePhoto: "Choose photo",
  changePhoto: "Change photo",
  preparing: "Preparing the image…",
  shareReady:
    "The image is ready. Choose Share… again to open the share sheet.",
  photoFailed: "Couldn't use that photo. Try another, or pick Dark or Light.",
  photoPermission:
    "Overload can't open your photos. You can allow it in Settings, or use Dark or Light.",
  renderFailed: "Couldn't make the image. Try again.",
  tryAgain: "Try again",
  setChanged:
    "This set changed since you opened it. The card now shows the saved values. Check it, then share again.",
  goalChanged:
    "This goal changed since you opened it. The card now shows the saved values. Check it, then share again.",
  gone: "This result isn't available anymore.",
  notReached: "This goal isn't reached yet. A card is available once it is.",
  notFinished: "Finish this workout to make a card from its sets.",
  noSets: "This workout has no saved sets.",
  downloaded: "Image downloaded",
} as const;
