/**
 * ============================================================================
 * DUAL-CELEBRATION INVITATION — EDITABLE CONTENT FILE (invitation-data.js)
 * ============================================================================
 *
 * HOW TO CUSTOMIZE THIS INVITATION:
 * 1. Edit only the text inside the quotes ("...") below. Keep all commas,
 *    colons, brackets [ ], and curly braces { } intact.
 * 2. Leave optional fields like mapUrl or photo src as "" (empty quotes) until
 *    you are ready to add them.
 * 3. To add photos:
 *    - Create a folder named `photos` next to `index.html`.
 *    - Save your images there (for example: photos/engagement-1.jpg).
 *    - Set the matching `src` field below to "./photos/engagement-1.jpg".
 *    - Supported formats: .jpg, .jpeg, .png, .webp, .gif, .avif (or https:// URLs).
 * 4. Save this file and refresh `index.html` in your browser to preview changes.
 * ============================================================================
 */

window.INVITATION_DATA = {
  meta: {
    pageTitle: "A Dual Family Celebration · Engagement & First Birthday",
    navTitle: "Family Celebration",
    familyHostLine: "With Joy & Warmest Blessings from Our Family",
    heroBadge: "Two Cherished Milestones · One Joyous Celebration",
    heroHeadline: "A Ring of Forever & A First Year of Wonder",
    heroSubheadline:
      "Join us as we celebrate a heartfelt engagement and our little girl's very first birthday surrounded by family and friends.",
    sharedDateSummary: "Saturday, Day Month Year",
    sharedCitySummary: "Grand Ballroom · Venue Name, City"
  },

  engagement: {
    id: "engagement",
    sectionLabel: "Celebration I · The Engagement",
    title: "Sister's Engagement Ceremony",
    coupleNames: "Sister's Name & Fiancé's Name",
    parentsLine: "Daughter of [Parents' Names] & Son of [Parents' Names]",
    invitationMessage:
      "With grateful hearts and joyous anticipation, our families invite you to share an evening of blessings, music, and warm hospitality as we celebrate their engagement and the beginning of their life together.",
    date: "Saturday, Day Month Year",
    time: "6:00 PM – 10:30 PM",
    ceremonyTime: "Ring Ceremony at 7:15 PM",
    dressCode: "Festive Formal · Berry Rose, Champagne & Ivory",
    venue: {
      name: "Venue Name · Emerald Hall",
      address: "123 Celebration Avenue, Neighborhood, City",
      landmark: "Main Garden Entrance, Ground Level",
      mapUrl: ""
    },
    schedule: [
      {
        time: "6:00 PM",
        title: "Guest Welcome & Refreshments",
        detail: "Warm family greetings, welcome drinks, and acoustic melodies in the foyer."
      },
      {
        time: "7:15 PM",
        title: "Ring Exchange & Family Blessings",
        detail: "The formal engagement ceremony followed by blessings from elders and loved ones."
      },
      {
        time: "8:15 PM",
        title: "Celebration Dinner & Toasts",
        detail: "Sit-down family dinner, heartfelt toasts, and evening music."
      }
    ],
    photos: [
      {
        id: "engagement-portrait-1",
        src: "",
        alt: "Couple Portrait Slot",
        caption: "Engagement portrait coming soon",
        aspectRatio: "4:3"
      },
      {
        id: "engagement-portrait-2",
        src: "",
        alt: "Family Celebration Moment",
        caption: "Ceremony keepsake frame",
        aspectRatio: "4:3"
      }
    ]
  },

  birthday: {
    id: "birthday",
    sectionLabel: "Celebration II · First Birthday",
    title: "Baby Girl's First Birthday",
    babyName: "Baby Girl's Name",
    turningAgeLabel: "Turning One",
    parentsLine: "Adored Daughter of [Parents' Names]",
    invitationMessage:
      "Twelve magical months of tiny giggles, first steps, and endless wonder! Come raise a toast, share sweet treats, and celebrate our sweet little girl turning one.",
    date: "Saturday, Day Month Year",
    time: "3:30 PM – 5:45 PM",
    cakeCuttingTime: "Cake Cutting at 4:45 PM",
    dressCode: "Playful Pastels · Soft Peach, Buttercream & Sky",
    themeNote: "Blossom Garden & Golden Stars",
    venue: {
      name: "Venue Name · Sunlit Courtyard",
      address: "123 Celebration Avenue, Neighborhood, City",
      landmark: "East Pavilion overlooking the Lawn",
      mapUrl: ""
    },
    milestones: [
      {
        label: "Favorite Song",
        value: "Twinkle Twinkle & Happy Clapping Tunes"
      },
      {
        label: "First Word",
        value: "Mama & Dada (with big smiles)"
      },
      {
        label: "Sweetest Habit",
        value: "Waving hello to every friendly face"
      },
      {
        label: "Loves Most",
        value: "Storybooks, bubbles & chasing sunshine"
      }
    ],
    activities: [
      {
        time: "3:30 PM",
        title: "Blossom Arrival & Keepsake Corner",
        detail: "Write a birthday wish card for her first-year memory box."
      },
      {
        time: "4:15 PM",
        title: "Bubble Play & Story Circle",
        detail: "Gentle games and joyful moments for little guests and family."
      },
      {
        time: "4:45 PM",
        title: "First Birthday Song & Cake Cutting",
        detail: "Gather around as she blows out her very first candle."
      }
    ],
    photos: [
      {
        id: "birthday-portrait-1",
        src: "",
        alt: "Birthday Girl Keepsake Slot",
        caption: "First birthday portrait coming soon",
        aspectRatio: "3:4"
      },
      {
        id: "birthday-portrait-2",
        src: "",
        alt: "First Year Milestone Frame",
        caption: "Twelve months of smiles",
        aspectRatio: "3:4"
      }
    ]
  },

  sharedDetails: {
    sectionLabel: "Day-Of Guide",
    title: "Celebration Timeline & Venue Details",
    subtitle:
      "One warm venue hosting our afternoon first birthday followed seamlessly by our evening engagement festivities.",
    timeline: [
      {
        time: "3:30 PM",
        occasion: "birthday",
        occasionLabel: "1st Birthday",
        title: "Birthday Welcome & Wishes Corner",
        detail: "Sunlit Courtyard opens with refreshments and keepsake wish cards."
      },
      {
        time: "4:45 PM",
        occasion: "birthday",
        occasionLabel: "1st Birthday",
        title: "Birthday Song & Cake Cutting",
        detail: "First birthday celebration cake, treats, and family portraits."
      },
      {
        time: "5:45 PM",
        occasion: "shared",
        occasionLabel: "Together",
        title: "Tea, Chai & Evening Transition",
        detail: "Relaxed family mingling as the celebration moves to the Ballroom."
      },
      {
        time: "7:15 PM",
        occasion: "engagement",
        occasionLabel: "Engagement",
        title: "Engagement Ring Ceremony",
        detail: "Formal ring exchange and blessings in Emerald Hall."
      },
      {
        time: "8:15 PM",
        occasion: "engagement",
        occasionLabel: "Engagement",
        title: "Celebration Dinner & Music",
        detail: "Evening feast, toasts, and dancing under warm lights."
      }
    ],
    venueOverview: {
      name: "Venue Name · Celebration Estate",
      address: "123 Celebration Avenue, Neighborhood, City",
      parkingNote: "Complimentary valet and family parking available at the Main Gate.",
      mapUrl: ""
    },
    practicalNotes: [
      {
        label: "Arrival & Hospitality",
        value: "Join us for either celebration or stay with us from afternoon into the evening."
      },
      {
        label: "Little Guests",
        value: "Quiet nursing/rest lounge and stroller-friendly pathways available on site."
      },
      {
        label: "Dietary Care",
        value: "Vegetarian, kid-friendly, and celebratory sweet options served throughout."
      }
    ]
  },

  closing: {
    headline: "Your Presence Is Our Greatest Gift",
    message:
      "Thank you for filling our family's milestones with love, laughter, and blessings. We cannot wait to celebrate both of these unforgettable chapters with you.",
    hostsSignature: "With Love, The [Family Last Name] Family",
    contactNote: "For travel or arrival assistance, please reach out to [Family Contact Name & Number]."
  }
};
