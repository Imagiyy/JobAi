import assert from "node:assert/strict";
import test from "node:test";
import {
  checkScamFlags,
  extractPassoutYears,
  inferEmploymentType,
  inferExperienceLevel,
  inferIsUnpaid,
  isIndiaEligible,
  isLikelyTestPosting,
  parseIndianLocation,
  parseRelativeWorkdayDate,
  parseSalaryText,
} from "../collectors/normalize";
import {
  filterAndSortListings,
  indexCatalogListings,
} from "../src/lib/browseEngine";
import { extractBranches, getCanonicalDomain } from "../src/lib/fields";
import { scoreListingForPreferences } from "../src/lib/matching";
import type { PublicListing } from "../src/types/listing";
import { EMPTY_PREFERENCES } from "../src/types/user";

test("isIndiaEligible blocks US/Indiana/Japan/Singapore leaks and accepts India", () => {
  assert.equal(isIndiaEligible("Bengaluru, Karnātaka, India"), true);
  assert.equal(isIndiaEligible("Noida", [], { strictIndiaOnly: true }), true);
  assert.equal(
    isIndiaEligible("Indianapolis, IN, USA", [], { strictIndiaOnly: true }),
    false
  );
  assert.equal(
    isIndiaEligible("Batesville, Indiana", [], { strictIndiaOnly: true }),
    false
  );
  assert.equal(
    isIndiaEligible("Ann Arbor, MI", [], { strictIndiaOnly: true }),
    false
  );
  assert.equal(
    isIndiaEligible("Remote Worldwide", [], { strictIndiaOnly: true }),
    false
  );
  assert.equal(
    isIndiaEligible("Remote Worldwide", [], { strictIndiaOnly: false }),
    true
  );
  assert.equal(
    isIndiaEligible("Home based - APAC", [], {
      title: "Embedded Linux Consultant - Japan",
    }),
    false
  );
  assert.equal(
    isIndiaEligible("Taiwan, Taipei", [], {
      title: "Workplace Designer, APAC and India",
    }),
    false
  );
});

test("parseIndianLocation maps diacritics, industrial hubs, and tier-2 cities", () => {
  assert.deepEqual(parseIndianLocation("Bengaluru, Karnātaka, India"), {
    city: "Bengaluru",
    state: "Karnataka",
  });
  assert.deepEqual(parseIndianLocation("Ranjangaon, Maharashtra"), {
    city: "Pune",
    state: "Maharashtra",
  });
  assert.deepEqual(parseIndianLocation("Vadodara"), {
    city: "Vadodara",
    state: "Gujarat",
  });
  assert.deepEqual(parseIndianLocation("Delhi, NY"), {
    city: "Delhi",
    state: "Delhi",
  });
  assert.deepEqual(parseIndianLocation("Indiana"), {
    city: null,
    state: null,
  });
});

test("inferEmploymentType avoids 'get' and training-manager false positives", () => {
  assert.equal(inferEmploymentType("Get Things Done Lead"), "full_time");
  assert.equal(
    inferEmploymentType("Graduate Engineer Trainee - Electrical"),
    "graduate_trainee"
  );
  assert.equal(
    inferEmploymentType(
      "Sr. Executive / Assistant Manager – Training Academy & Trainee Engagement"
    ),
    "full_time"
  );
  assert.equal(inferEmploymentType("Embedded Systems Intern"), "internship");
  assert.equal(inferEmploymentType("Interim Engineering Intern_2027_HW"), "internship");
  assert.equal(inferEmploymentType("Operational Specialist - Young Graduate Trainee"), "graduate_trainee");
  assert.equal(inferEmploymentType("BHEL Engineer Trainee - Electrical"), "graduate_trainee");
  assert.equal(inferEmploymentType("Graduate Apprentice Trainee"), "apprenticeship");
});

test("inferExperienceLevel and inferIsUnpaid handle common edge cases", () => {
  assert.equal(inferExperienceLevel("Embedded Firmware Intern"), "student");
  assert.equal(inferExperienceLevel("Interim Engineering Intern_2027_SW"), "student");
  assert.equal(inferExperienceLevel("Graduate Engineer Trainee"), "fresher");
  assert.equal(inferExperienceLevel("Operational Specialist - Young Graduate Trainee"), "fresher");
  assert.equal(inferExperienceLevel("Senior SoC Architect"), "senior");
  assert.equal(inferIsUnpaid("Unpaid summer internship"), true);
  assert.equal(inferIsUnpaid("This is not an unpaid role"), false);
});

test("extractPassoutYears matches batch phrasing without false years", () => {
  assert.deepEqual(
    extractPassoutYears("Software Intern", "Open to 2026/27 batch B.Tech students."),
    [2026, 2027]
  );
  assert.deepEqual(
    extractPassoutYears("Backend Engineer", "Founded in 2020. FY 2026 growth team."),
    []
  );
  assert.deepEqual(
    extractPassoutYears("GET", "Graduating in 2025 - 2027 cohort."),
    [2025, 2026, 2027]
  );
  assert.deepEqual(
    extractPassoutYears("Interim Engineering Intern_2027_HW", ""),
    [2027]
  );
  assert.deepEqual(
    extractPassoutYears("Summer 2027 Intern - Software Engineering", ""),
    [2027]
  );
  assert.deepEqual(
    extractPassoutYears("Technical Internship (2026)", "Bachelor/Master student"),
    [2026]
  );
  assert.deepEqual(
    extractPassoutYears("2026 | India | Bengaluru | Industrial Trainee", ""),
    [2026]
  );
  assert.deepEqual(
    extractPassoutYears("Senior Manager Control Tower", "Graduates of 2024 welcome."),
    []
  );
});

test("parseSalaryText parses INR, LPA, and USD ranges", () => {
  assert.deepEqual(parseSalaryText("₹15,000 - ₹25,000 per month"), {
    pay_min: 15000,
    pay_max: 25000,
    pay_period: "monthly",
    currency: "INR",
  });
  assert.deepEqual(parseSalaryText("5 - 8 LPA"), {
    pay_min: 500000,
    pay_max: 800000,
    pay_period: "annual",
    currency: "INR",
  });
  assert.deepEqual(parseSalaryText("$80k - $120k per year"), {
    pay_min: 80000,
    pay_max: 120000,
    pay_period: "annual",
    currency: "USD",
  });
});

test("checkScamFlags flags fee scams on private roles but exempts Gov/PSU", () => {
  assert.equal(
    checkScamFlags("Intern", "Pay registration fee of Rs 500", false).scamFlag,
    true
  );
  assert.equal(
    checkScamFlags("SSC CGL", "Pay registration fee of Rs 100", true).scamFlag,
    false
  );
  assert.equal(isLikelyTestPosting("Test Jerin"), true);
  assert.equal(isLikelyTestPosting("Test Automation Engineer"), false);
  assert.ok(parseRelativeWorkdayDate("Posted 5 Days Ago"));
});

test("getCanonicalDomain and extractBranches classify core engineering roles", () => {
  assert.equal(
    getCanonicalDomain({ title: "RTL Design Verification Engineer (SystemVerilog)" }),
    "Semiconductor & VLSI"
  );
  assert.equal(
    getCanonicalDomain({ title: "FuSa Engineering Group Manager_ISO 26262" }),
    "Embedded & Firmware"
  );
  assert.equal(
    getCanonicalDomain({ title: "Control & Protection Engineer" }),
    "Electrical & Electronics"
  );
  assert.equal(
    getCanonicalDomain({ title: "product design", field: "design" }),
    "Product & Design"
  );
  assert.equal(
    getCanonicalDomain({ title: "AWS SaaS Dev_Java_6 to 9yrs_RA" }),
    "Software & CS"
  );
  assert.equal(
    getCanonicalDomain({ title: "Senior Lead Digital Verification CAD Flow Engineer" }),
    "Semiconductor & VLSI"
  );
  assert.equal(
    getCanonicalDomain({ title: "Interim Engineering Intern_2027_HW" }),
    "Hardware & Mechanical"
  );
  assert.equal(
    getCanonicalDomain({ title: "Interim Engineering Intern_2027_SW" }),
    "Software & CS"
  );
  assert.equal(
    getCanonicalDomain({ title: "HR Intern", field: "Robotics" }),
    "Finance, Legal & Ops"
  );
  assert.equal(
    getCanonicalDomain({ title: "Trainer Intern", field: "Robotics" }),
    "Education & Support"
  );
  assert.deepEqual(
    extractBranches("Senior Lead Digital Verification CAD Flow Engineer", ""),
    []
  );
  assert.deepEqual(
    extractBranches("Embedded Firmware Intern", "ARM Cortex-M, RTOS, PCB bringup"),
    ["ECE", "EEE"]
  );
});

test("browseEngine filters, sorts, and paginates accurately", () => {
  const sample: PublicListing[] = [
    {
      id: "1",
      source_id: "workday",
      title: "Embedded Firmware Intern",
      company_name: "Analog Devices",
      summary_plain: "ARM Cortex-M microcontroller firmware",
      apply_url: "https://example.com/1",
      attribution_name: "ADI",
      attribution_url: null,
      employment_type: "internship",
      work_mode: "onsite",
      field: "Embedded & Firmware",
      industry: "Semiconductor",
      experience_level: "student",
      education_level: "ug",
      passout_years: [2027],
      city: "Bengaluru",
      state: "Karnataka",
      country_code: "IN",
      currency: "INR",
      pay_min: 35000,
      pay_max: 45000,
      pay_period: "monthly",
      is_unpaid: false,
      is_gov_psu: false,
      gov_meta: null,
      deadline: "2027-01-15",
      posted_at: "2026-12-20T00:00:00.000Z",
    },
    {
      id: "2",
      source_id: "manual_gov",
      title: "DRDO ARDE Graduate Apprentices",
      company_name: "DRDO",
      summary_plain: "Electrical and Mechanical engineering apprentices",
      apply_url: "https://www.drdo.gov.in",
      attribution_name: "DRDO",
      attribution_url: null,
      employment_type: "apprenticeship",
      work_mode: "onsite",
      field: "Defence R&D",
      industry: "Government / PSU",
      experience_level: "fresher",
      education_level: "ug",
      passout_years: [2026],
      city: "Pune",
      state: "Maharashtra",
      country_code: "IN",
      currency: "INR",
      pay_min: 15000,
      pay_max: 15000,
      pay_period: "monthly",
      is_unpaid: false,
      is_gov_psu: true,
      gov_meta: null,
      deadline: "2027-01-01",
      posted_at: "2026-12-10T00:00:00.000Z",
    },
  ];

  const { indexed, facets } = indexCatalogListings(sample);
  const byBranch = filterAndSortListings(indexed, facets, { branches: ["ECE"] }, Date.now());
  assert.equal(byBranch.total, 1);
  assert.equal(byBranch.items[0].id, "1");

  const byMultiBranch = filterAndSortListings(indexed, facets, { branches: ["ECE", "ME"] }, Date.now());
  assert.equal(byMultiBranch.total, 2);

  const byMultiDomain = filterAndSortListings(
    indexed,
    facets,
    { domains: ["Embedded & Firmware", "Gov / PSU & Civil Services"] },
    Date.now()
  );
  assert.equal(byMultiDomain.total, 2);

  const byMultiType = filterAndSortListings(
    indexed,
    facets,
    { employmentTypes: ["internship", "apprenticeship"] },
    Date.now()
  );
  assert.equal(byMultiType.total, 2);

  const byMultiBatchStrict = filterAndSortListings(
    indexed,
    facets,
    { passoutYears: [2026], includeUnlistedBatch: false },
    Date.now()
  );
  assert.equal(byMultiBatchStrict.total, 1);
  assert.equal(byMultiBatchStrict.items[0].id, "2");

  const byMultiStateWithRemote = filterAndSortListings(
    indexed,
    facets,
    { states: ["__remote__", "Maharashtra"] },
    Date.now()
  );
  assert.equal(byMultiStateWithRemote.total, 1);
  assert.equal(byMultiStateWithRemote.items[0].id, "2");

  const unrelatedCompanyIndustry = indexCatalogListings([
    {
      ...sample[1],
      id: "3",
      title: "Trade Compliance Specialist",
      summary_plain: "Handles customs compliance paperwork",
      field: "Compliance",
      industry: "Semiconductor / Embedded / AI",
    },
  ]);
  const byEmbedded = filterAndSortListings(
    unrelatedCompanyIndustry.indexed,
    unrelatedCompanyIndustry.facets,
    { q: "embedded" },
    Date.now()
  );
  assert.equal(byEmbedded.total, 0);

  const byDeadline = filterAndSortListings(indexed, facets, { sort: "deadline" }, Date.now());
  assert.equal(byDeadline.items[0].id, "2");

  const byPay = filterAndSortListings(indexed, facets, { sort: "pay_first" }, Date.now());
  assert.equal(byPay.items[0].id, "1");

  const score = scoreListingForPreferences(
    indexed[0].listing,
    {
      ...EMPTY_PREFERENCES,
      include_keywords: ["embedded"],
      preferred_branches: ["ECE"],
    },
    new Date("2026-12-21T00:00:00.000Z").getTime()
  );
  assert.ok(score !== null && score >= 70);
});
