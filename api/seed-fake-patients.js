import { getStorageDebugInfo, putJson } from "./_lib/storage.js";

function isoNow() {
  return new Date().toISOString();
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}

function fakeDateWithinDays(daysBack = 30) {
  const d = new Date(Date.now() - randInt(0, daysBack) * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

function makePhone() {
  // fictional US number, 555 block
  return `+1 (555) ${randInt(100, 999)}-${randInt(1000, 9999)}`;
}

function safeEmail(name) {
  return `${name.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@example.test`;
}

function patientLabelFromGuid(guid) {
  return `PT-${guid.slice(-6).toUpperCase()}`;
}

export default async function handler(req, res) {
  try {
    const storage = getStorageDebugInfo();
    if (storage.provider === "vercel" && !storage.hasVercelBlobToken) {
      return res.status(500).json({ ok: false, error: "Missing BLOB_READ_WRITE_TOKEN" });
    }
    if (storage.provider === "azure" && !storage.hasConnectionString) {
      return res.status(500).json({ ok: false, error: "Missing AZURE_STORAGE_CONNECTION_STRING" });
    }

    // 20 famous cartoon characters (Muppets included)
    const characters = [
      { name: "Kermit the Frog", franchise: "Muppets" },
      { name: "Miss Piggy", franchise: "Muppets" },
      { name: "Gonzo", franchise: "Muppets" },
      { name: "Fozzie Bear", franchise: "Muppets" },
      { name: "Scooby-Doo", franchise: "Scooby-Doo" },
      { name: "Shaggy Rogers", franchise: "Scooby-Doo" },
      { name: "Bugs Bunny", franchise: "Looney Tunes" },
      { name: "Daffy Duck", franchise: "Looney Tunes" },
      { name: "Mickey Mouse", franchise: "Disney" },
      { name: "Donald Duck", franchise: "Disney" },
      { name: "Homer Simpson", franchise: "The Simpsons" },
      { name: "Marge Simpson", franchise: "The Simpsons" },
      { name: "SpongeBob SquarePants", franchise: "SpongeBob SquarePants" },
      { name: "Patrick Star", franchise: "SpongeBob SquarePants" },
      { name: "Rick Sanchez", franchise: "Rick and Morty" },
      { name: "Morty Smith", franchise: "Rick and Morty" },
      { name: "Velma Dinkley", franchise: "Scooby-Doo" },
      { name: "Bart Simpson", franchise: "The Simpsons" },
      { name: "Tom (Tom and Jerry)", franchise: "Tom and Jerry" },
      { name: "Jerry (Tom and Jerry)", franchise: "Tom and Jerry" }
    ];

    const locations = ["Van Nuys", "Santa Clarita"];
    const languages = ["English", "Spanish", "Armenian", "Tagalog", "Korean"];
    const referringSources = ["Self", "Probation", "Court", "DCFS", "Primary Care", "Friend/Family"];
    const living = ["Stable housing", "Transitional housing", "Unhoused", "Sober living", "Staying with friends"];
    const employment = ["Employed FT", "Employed PT", "Unemployed", "Student", "Retired"];
    const stages = ["Precontemplation", "Contemplation", "Preparation", "Action", "Maintenance"];

    const substanceMenus = [
      ["Alcohol"],
      ["Methamphetamine"],
      ["Cannabis"],
      ["Opioids (non-medical)"],
      ["Cocaine"],
      ["Benzodiazepines (non-medical)"],
      ["Nicotine"],
      ["Alcohol", "Cannabis"],
      ["Methamphetamine", "Cannabis"],
      ["Alcohol", "Stimulants (other)"]
    ];

    const mentalHealth = [
      ["Anxiety"],
      ["Depression"],
      ["PTSD"],
      ["ADHD"],
      ["OCD"],
      ["Bipolar disorder"],
      ["None reported"]
    ];

    const legalFlags = [
      { hasCourt: true, program: "AB109", officer: "Officer Stone", nextCourt: "2026-03-10" },
      { hasCourt: true, program: "Drug Court", officer: "Officer Rivera", nextCourt: "2026-03-15" },
      { hasCourt: false, program: null, officer: null, nextCourt: null }
    ];

    const seeded = [];

    for (const c of characters) {
      const patientGuid = crypto.randomUUID();
      const submissionId = crypto.randomUUID();
      const createdAt = fakeDateWithinDays(20);
      const lastSubmissionAt = createdAt;

      const loc = pick(locations);
      const lang = pick(languages);

      const legal = pick(legalFlags);
      const subs = pick(substanceMenus);
      const mh = pick(mentalHealth);

      // Patient "card" (your roster data)
      const patientCard = {
        patientGuid,
        createdAt,
        lastSubmissionAt,
        lastSubmissionId: submissionId,
        location: loc,
        preferredLanguage: lang,

        // Safe display fields for demo/testing (not real PHI)
        displayName: c.name,             // ok for fake demo
        franchise: c.franchise,
        displayId: patientLabelFromGuid(patientGuid),
        status: "Active"
      };

      // Intake payload (richer data)
      const intake = {
        submissionId,
        patientGuid,
        createdAt: lastSubmissionAt,

        // Intake-ish fields
        location: loc,
        preferredLanguage: lang,
        referringSource: pick(referringSources),
        substances: subs,
        substanceUseFrequency: pick(["Daily", "3-5x/week", "1-2x/week", "Binge pattern", "In remission"]),
        withdrawalRisk: pick(["Low", "Moderate", "High"]),
        mentalHealth: mh,
        stageOfChange: pick(stages),
        housingStatus: pick(living),
        employmentStatus: pick(employment),

        // Contact-like fields (fictional)
        phone: makePhone(),
        email: safeEmail(c.name),
        emergencyContact: {
          name: pick(["Sam", "Alex", "Taylor", "Jordan", "Casey", "Riley"]) + " (fictional)",
          relationship: pick(["Friend", "Family", "Partner", "Roommate"]),
          phone: makePhone()
        },

        // Medical-ish flags (fictional)
        medical: {
          primaryCare: pick(["Yes", "No"]),
          currentMeds: pick(["None", "Unknown", "Yes"]),
          allergies: pick(["None", "Penicillin", "Peanuts", "Latex", "Unknown"])
        },

        // Legal/court-ish (fictional)
        legal: {
          hasCourtInvolvement: legal.hasCourt,
          program: legal.program,
          supervisingOfficer: legal.officer,
          nextCourtDate: legal.nextCourt
        },

        notes: `Seeded test intake for ${c.name}. Generated ${isoNow()}.`
      };

      // Write patient card + intake
      await putJson(
        `patients/${patientGuid}/system/patient.json`,
        patientCard
      );

      await putJson(
        `patients/${patientGuid}/intake/${submissionId}.json`,
        intake
      );

      seeded.push({
        patientGuid,
        displayName: c.name,
        location: loc,
        submissionId
      });
    }

    res.status(200).json({
      ok: true,
      seededCount: seeded.length,
      seeded
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err?.message || err) });
  }
}
