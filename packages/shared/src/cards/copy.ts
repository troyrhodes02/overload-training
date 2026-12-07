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

  // ── Refinement R1 (design §16.8) ──
  shareIcon: "Share",
  shareIconHint: "Shares this workout's structure or one set as a card",
  menuStructure: "Share workout structure",
  menuSetCard: "Share a set as a card",
  shareAsCard: "Share as card",
  shareAsCardHint: "Makes a progress card of this set",
  setRowCard: (setNumber: number) => `Make a card of set ${setNumber}`,
  templateLabel: "Template",
  templates: { classic: "Classic", spotlight: "Spotlight", panel: "Panel" },
  templatePosition: (name: string, index: number, count: number) =>
    `Template, ${name}, ${index + 1} of ${count}`,
  templateHint: "Swipe up or down to change the template",
  backgroundLabel: "Background",
  backgrounds: { dark: "Dark", light: "Light" },
  media: "Photo or video",
  mediaPhoto: "Photo",
  mediaVideo: (length: string) => `Video · ${length}`,
  mediaWeb: "Photo or video…",
  mediaMenu: {
    camera: "Take Photo or Video",
    library: "Choose from Library",
    remove: "Remove Photo or Video",
    cancel: "Cancel",
  },
  detailsLabel: "Details",
  details: {
    date: "Date",
    achieved: "Reached with",
    displayName: "Display name",
    username: "Username",
  },
  shareVideo: "Share video",
  downloadVideo: "Download video",
  making: (percent: number) => `Making your video… ${percent}%`,
  keepOpen: "Keep this tab open.",
  cancelExport: "Cancel",
  /** Spoken: the header also has a Cancel, which closes the composer. */
  cancelExportLabel: "Cancel making the video",
  videoFailed: "Couldn't make the video. Try again, or use a photo.",
  videoUnusable: "Couldn't use that video. Try another, or use a photo.",
  videoTooShort: "That video is too short. Choose one at least 1 second long.",
  videoTooLarge: "That video is too large. Choose one under 1 GB.",
  /** R5 (design §19.1, RD-76): what the video file will hold. */
  exportWhole: (length: string) => `Exports the whole clip · ${length}`,
  exportRange: (start: string, end: string, source: string) =>
    `Exports ${start}–${end} of ${source}`,
  exportLimit: " · Up to 60 s",
  cameraDenied:
    "Overload can't use the camera. You can allow it in Settings, or choose from your library.",
  noCamera:
    "There's no camera available here. Choose from your library instead.",
  openSettings: "Open Settings",
  videoDone: "Video ready",
  videoDownloaded: "Video downloaded",
  videoShareReady:
    "The video is ready. Choose Share… again to open the share sheet.",
  exportNoteVideo:
    "Only your clip and what's on the card are in the video. It has no sound. Once shared, it can't be taken back.",
  needsUpdate: "Update Overload to use the camera and video.",
  photoChip: "Photo",
  /** R3 (design §17, RD-59): framing the photo or video. */
  adjust: {
    action: "Adjust",
    actionHint: "Zoom, move, flip, or fit the photo or video",
    gestureHint: "Pinch to zoom. Drag to move.",
    webHint:
      "Drag the preview to move it. Pinch, or scroll with Ctrl or ⌘, to zoom.",
    webTitle: "Adjust photo or video",
    media: "Photo or video",
    mediaHint: "Swipe up or down to zoom. Use the actions to move it.",
    modeLabel: "Fill or Fit",
    fill: "Fill",
    fit: "Fit",
    flip: "Flip",
    reset: "Reset",
    done: "Done",
    zoom: "Zoom",
    move: {
      left: "Move left",
      right: "Move right",
      up: "Move up",
      down: "Move down",
    },
  },
  /** R5 (design §19.2, RD-77): the media row and Change media. */
  mediaRow: "Photo or video",
  change: "Change",
  changeWeb: "Change…",
  changeHint: "Changes the photo or video",
  changeLabel: "Change photo or video",
  remove: "Remove",
  removeLabel: "Remove photo or video",
  /** R5 (design §19.3–§19.4, RD-80, RD-81): trimming a video. */
  trim: {
    action: "Trim",
    actionHint: "Chooses the part of the video the card uses",
    title: "Trim the video",
    start: "Start",
    end: "End",
    length: "Length",
    limit: "Up to 60 s",
    startHandle: "Start of clip",
    endHandle: "End of clip",
    handleHint: "Swipe up or down to move it by half a second.",
    keysHint: "← → move half a second. Page Up and Page Down move 5 seconds.",
    timeline: "Clip timeline",
    cancel: "Cancel",
    /** Spoken: the header also has a Cancel (it closes the composer). */
    cancelLabel: "Cancel trim",
    reset: "Reset",
    done: "Done",
  },
  /** R4 (design §18.4, RD-71): the 3 × 3 Position control. */
  position: {
    label: "Position",
    hint: "Places the card's text and numbers.",
    names: {
      "top-left": "Top left",
      "top-center": "Top center",
      "top-right": "Top right",
      "middle-left": "Middle left",
      "middle-center": "Middle center",
      "middle-right": "Middle right",
      "bottom-left": "Bottom left",
      "bottom-center": "Bottom center",
      "bottom-right": "Bottom right",
    },
  },
  chooseSet: "Choose a set",
  workoutBack: "Workout",
} as const;
