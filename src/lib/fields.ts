export const CANONICAL_DOMAINS = [
  "Semiconductor & VLSI",
  "Embedded & Firmware",
  "Electrical & Electronics",
  "Software & CS",
  "AI, Data & Analytics",
  "Cybersecurity & Networking",
  "Hardware & Mechanical",
  "Gov / PSU & Civil Services",
  "Product & Design",
  "Sales, Marketing & Growth",
  "Finance, Legal & Ops",
  "Science, Biotech & Healthcare",
  "Education & Support",
  "Other",
] as const;

export type CanonicalDomain = (typeof CANONICAL_DOMAINS)[number];

export const ENGINEERING_BRANCHES = [
  "ECE",
  "EEE",
  "CSE",
  "IT",
  "ME",
  "Civil",
  "Instrumentation",
  "Chemical",
  "Biotech",
  "Aerospace",
] as const;

export type EngineeringBranch = (typeof ENGINEERING_BRANCHES)[number];

export interface ClassifiableListing {
  title: string;
  field?: string | null;
  industry?: string | null;
  is_gov_psu?: boolean;
  summary_plain?: string | null;
  canonical_domain?: string | null;
}

/**
 * Maps any listing (regardless of source department naming) into a consistent
 * domain bucket for Browse filtering, card badges, and ingest persistence.
 */
export function getCanonicalDomain(listing: ClassifiableListing): CanonicalDomain {
  if (listing.is_gov_psu) return "Gov / PSU & Civil Services";

  if (
    listing.canonical_domain &&
    (CANONICAL_DOMAINS as readonly string[]).includes(listing.canonical_domain)
  ) {
    return listing.canonical_domain as CanonicalDomain;
  }

  const normalizeTokens = (s: string) =>
    s.toLowerCase().replace(/[_/]+/g, " ");

  const title = normalizeTokens(listing.title);
  const field = normalizeTokens(listing.field ?? "");
  const industry = normalizeTokens(listing.industry ?? "");
  const primary = `${title} ${field}`;
  const full = `${primary} ${industry}`;

  // 0. Guard against engineering department tags (e.g. "Robotics") hijacking clearly non-tech titles.
  if (
    /\b(hr|human resources|recruiter|talent acquisition|payroll|people ops|trainer|inventory management|operations management|warehouse|finance|accounting|accountant|legal|compliance|sales|business development|marketing|copywriter)\b/.test(
      title
    ) &&
    !/\b(engineer|developer|embedded|firmware|vlsi|rtl|fpga|hardware|electrical|electronics|software|sde|swe|ai\b|ml\b|data scien|robotics|iot)\b/.test(
      title
    )
  ) {
    if (/\b(trainer|training)\b/.test(title)) return "Education & Support";
    if (/\b(sales|business development|marketing|copywriter)\b/.test(title)) {
      return "Sales, Marketing & Growth";
    }
    return "Finance, Legal & Ops";
  }

  // 1. Core Semiconductor / VLSI / Silicon (checked before generic CAD / Mechanical)
  if (
    /\b(vlsi|rtl|fpga|asic|soc\b|verilog|systemverilog|uvm|dft\b|physical design|floorplan|sta\b|synthesis|chiplet|silicon|semiconductor|cmos|serdes|ddr\d?|pcie|hbm\b|eda\b|cad flow|digital verification|lithography|photomask|post-silicon|timing closure|design verification|analog ic|layout engineer|tapeout|wafer|foundry|sram|dram|nand)\b/.test(
      primary
    )
  ) {
    return "Semiconductor & VLSI";
  }

  // 2. Embedded / Firmware / Robotics / Automotive FuSa
  if (
    /\b(embedded|firmware|rtos|freertos|zephyr|microcontroller|mcu|stm32|bare[\s-]?metal|autosar|can bus|linux kernel|device driver|bsp\b|iot\b|robotics|drone|ros\b|mechatronics|bring[\s-]?up|ecu\b|bios|uefi|bootloader|fusa\b|iso\s?26262|functional safety|radar|lidar|adas|tolling systems)\b/.test(
      primary
    )
  ) {
    return "Embedded & Firmware";
  }

  // 3. Electrical / Electronics / Power / Control & Protection
  if (
    /\b(electrical|electronics|power electronics|pcb\b|analog|rf\s|rf\b|antenna|bms\b|emc\b|emi\b|switchgear|substation|high voltage|power system|instrumentation|plc\b|scada|control system|control\s*&\s*protection|circuit design|board bring|avionic|hardware safety|power amplifier|battery management|charger|charging|inverter|motor control|harness|wiring|traction|transformer|grid)\b/.test(
      primary
    )
  ) {
    return "Electrical & Electronics";
  }

  // 4. AI / Data / ML / Analytics / Governance
  if (
    /\b(ai\b|ml\b|machine learning|deep learning|nlp\b|llm\b|computer vision|data scien|data engineer|data analyst|analytics|bi analyst|research scientist|applied scientist|gen\s?ai|data governance|data migration|semantic data|mdm\b|knime|databricks|snowflake|bigquery|etl\b|statistician|scientist)\b/.test(
      primary
    )
  ) {
    return "AI, Data & Analytics";
  }

  // 5. Cybersecurity & Networking / Telecom
  if (
    /\b(cybersecurity|cyber\s+security|infosec|appsec|soc analyst|iam\b|identity\b|zero trust|devsecops|security engineer|security architect|security researcher|security consultant|threat advisor|threat intel|offensive security|network engineer|telecom|5g\b|optical|wi-fi|bluetooth|wireless|modem|routing|switching|packet|firewall|cryptograph|penetration test)\b/.test(
      primary
    )
  ) {
    return "Cybersecurity & Networking";
  }

  // 6. Software & CS / Enterprise IT / Cloud / Solutions
  if (
    /\b(software|sw\b|developer|sde|swe\b|backend|frontend|full[\s-]?stack|mobile|ios\b|android|devops|sre\b|cloud|kubernetes|k8s|platform engineer|infrastructure|qa\b|sdet|compiler|systems engineer|systems analyst|test automation|programming|site reliability|solutions? architect|technical architect|solution engineer|solutions? engineer|forward deployed|deployment engineer|eclipse|plugin|aem\b|sap\b|salesforce|sfdc|oracle|erp\b|crm\b|business systems|flasharray|api\b|microservices|java\b|python\b|golang|rust\b|react|typescript|database|postgres|sql\b|information technology|it systems|it specialist|verification engineer|automation test)\b/.test(
      primary
    )
  ) {
    return "Software & CS";
  }

  // 7. Hardware / Mechanical / Industrial / Manufacturing / Civil
  if (
    /\b(hardware|hw\b|mechanical|cad\b|cae\b|thermal|structural|manufacturing|industrial engineer|industrial solutions|production|quality engineer|reliability|automotive|battery|aerospace|civil engineer|mechatronic|validation engineer|test engineer|lab technician|supplier quality|process planner|process specialist|process engineer|assembly|packaging|rexroth|hse\b|ehs\b|water\b|fpso|costing engineer|graduate engineering technician|automation engineer|tooling|cnc\b|materials|metallurg|piping|hvac|plant|maintenance|field engineer|technician|engineering manager|engineering lead)\b/.test(
      primary
    )
  ) {
    return "Hardware & Mechanical";
  }

  // 8. Product & Design
  if (
    /\b(product manager|product management|product design|product owner|product commercialization|industrial design|experience design|ux\b|ui\b|designer|graphic|creative|brand|animation|illustrator|copywriter|user research|content design)\b/.test(
      primary
    )
  ) {
    return "Product & Design";
  }

  // 9. Sales, Marketing & Growth
  if (
    /\b(sales|account executive|account manager|business development|bdm\b|marketing|growth|seo\b|content|social media|partnerships|communications|pr\b|go to market|gtm\b|commercial|presales|pre-sales|solutions consultant|solution consultant|engagement principal)\b/.test(
      primary
    )
  ) {
    return "Sales, Marketing & Growth";
  }

  // 10. Finance, Legal, Consulting & Ops
  if (
    /\b(finance|financial|accountant|accounting|audit|tax\b|legal|counsel|compliance|operations|supply chain|logistics|procurement|purchasing|buyer|warehouse|hr\b|human resources|recruiter|talent|people ops|employee relations|payroll|risk|fp&a|treasury|controller|collections?|lending|underwriting|actuar|claims|credit|banking|wealth|consulting|consultant|advisory|project manage|program manage|pmo\b|strategy|planning|real estate|workplace|facilities|admin|executive assistant|office manager)\b/.test(
      primary
    )
  ) {
    return "Finance, Legal & Ops";
  }

  // 11. Science, Biotech & Healthcare
  if (
    /\b(biotech|pharma|clinical|chemist|chemistry|lab\b|laboratory|biology|microbio|medical|healthcare|nurse|doctor|regulatory|environmental|assay|toxicology|biomedical|life science|genetic|molecular|diagnostics|safety specialist)\b/.test(
      full
    )
  ) {
    return "Science, Biotech & Healthcare";
  }

  // 12. Education, Training & Support
  if (
    /\b(teacher|tutor|educator|trainer|training|curriculum|customer support|customer success|customer experience|customer service|technical support|field service|helpdesk|support engineer|support specialist|service delivery)\b/.test(
      primary
    )
  ) {
    return "Education & Support";
  }

  // Industry fallback for generic "Engineer" / "Architect" / "Associate" titles.
  if (/\b(engineer|engineering|architect|verification|testing|test|system|systems|research)\b/.test(title)) {
    if (/semiconductor|vlsi|silicon|chip|eda|fpga/.test(industry)) return "Semiconductor & VLSI";
    if (/embedded|robotics|drone|autosar/.test(industry)) return "Embedded & Firmware";
    if (/electrical|power|energy|instrumentation/.test(industry)) return "Electrical & Electronics";
    if (/automotive|aerospace|manufacturing|hardware|ev\b/.test(industry)) return "Hardware & Mechanical";
    if (/software|saas|cloud|devtools|fintech|ai\b|data|cyber|gaming/.test(industry)) return "Software & CS";
  }
  if (/\b(associate|manager|analyst|director|specialist|officer|executive)\b/.test(title)) {
    if (/consulting|audit|finance|banking|fintech|logistics|retail/.test(industry)) {
      return "Finance, Legal & Ops";
    }
    if (/biotech|pharma|life science|healthcare/.test(industry)) {
      return "Science, Biotech & Healthcare";
    }
  }

  return "Other";
}

/**
 * Extracts explicit engineering / technical branch tags (e.g. ECE, EEE, CSE, IT, ME)
 * from title, summary, and department field so students can filter by stream.
 */
export function extractBranches(
  title: string,
  summary = "",
  field?: string | null
): EngineeringBranch[] {
  const text = `${title} ${field ?? ""} ${summary}`.replace(/[_/]+/g, " ");
  const out = new Set<EngineeringBranch>();
  const isChipCad = /\b(cad flow|digital verification|rtl|vlsi|asic|physical design|eda\b)\b/i.test(text);

  if (
    /\b(ece|e\.c\.e|electronics\s+(?:and|&)\s+comm(?:unication)?|telecomm|rf\b|wireless|embedded|firmware|vlsi|rtl\b|fpga|asic|verilog|systemverilog|soc\b|signal processing|microcontroller|antenna|modem)\b/i.test(
      text
    )
  ) {
    out.add("ECE");
  }
  if (
    /\b(eee|e\.e\.e|electrical\s+(?:and|&)\s+electronics|electrical\s+eng|power electronics|power systems|high voltage|switchgear|substation|transformer|motor control|bms\b|inverter|plc\b|scada|wiring|harness|pcb\b|analog)\b/i.test(
      text
    )
  ) {
    out.add("EEE");
  }
  if (
    /\b(cse|c\.s\.e|computer\s+science|software\s+eng|backend|frontend|full[\s-]?stack|compiler|distributed systems|machine learning|deep learning|data scien|algorithm|kernel|sde\b|swe\b|kubernetes|devops|cybersecurity)\b/i.test(
      text
    )
  ) {
    out.add("CSE");
  }
  if (
    /\b(information\s+technology|b\.?tech\s+it\b|it\s+systems|it\s+infra|cloud\s+eng|sysadmin|network\s+eng|enterprise\s+apps|sap\b|salesforce|sdet|qa\s+eng|web\s+dev|application\s+support)\b/i.test(
      text
    )
  ) {
    out.add("IT");
  }
  if (
    !isChipCad &&
    /\b(mechanical\s+eng|mechanical|cad\b|cae\b|solidworks|catia|ansys|thermal|hvac|manufacturing\s+eng|production\s+eng|automotive|chassis|powertrain|piping|cnc\b|tooling)\b/i.test(
      text
    )
  ) {
    out.add("ME");
  }
  if (
    /\b(civil\s+eng|structural\s+eng|construction|geotechnical|water\s+eng|environmental\s+eng|autocad\s+civil|surveyor)\b/i.test(
      text
    )
  ) {
    out.add("Civil");
  }
  if (
    /\b(instrumentation|control\s+(?:and|&)\s+instrumentation|control\s+systems|control\s*&\s*protection|automation\s+eng|mechatronics|sensors?\s+eng|plc\b|scada|dcs\b)\b/i.test(
      text
    )
  ) {
    out.add("Instrumentation");
  }
  if (
    /\b(chemical\s+eng|process\s+eng|petrochemical|refinery|polymer|fpso|materials?\s+eng|metallurg)\b/i.test(
      text
    )
  ) {
    out.add("Chemical");
  }
  if (
    /\b(biotech|biomedical|bioinformatics|pharma|microbio|molecular|clinical\s+research|assay|genetics)\b/i.test(
      text
    )
  ) {
    out.add("Biotech");
  }
  if (
    /\b(aerospace|aeronautical|avionics|flight\s+control|propulsion|drone|uav\b|satellite|spacecraft|orbit)\b/i.test(
      text
    )
  ) {
    out.add("Aerospace");
  }

  return Array.from(out);
}
