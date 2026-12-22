import type { PublicListing } from "@/types/listing";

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

/**
 * Maps any listing (regardless of source department naming) into a consistent
 * domain bucket for Browse filtering and clean card badges.
 */
export function getCanonicalDomain(
  listing: Pick<PublicListing, "title" | "field" | "industry" | "is_gov_psu" | "summary_plain">
): CanonicalDomain {
  if (listing.is_gov_psu) return "Gov / PSU & Civil Services";

  const primary = `${listing.title} ${listing.field ?? ""}`.toLowerCase();
  const full = `${primary} ${listing.industry ?? ""}`.toLowerCase();

  if (
    /\b(vlsi|rtl|fpga|asic|soc\s|verilog|systemverilog|uvm|dft|physical design|floorplan|sta\b|synthesis|chiplet|silicon|semiconductor|cmos|serdes|ddr|pcie|eda\b|lithography|photomask|post-silicon|timing closure|verification engineer|design verification|analog ic|layout engineer|tapeout|wafer)\b/.test(
      primary
    )
  ) {
    return "Semiconductor & VLSI";
  }
  if (
    /\b(embedded|firmware|rtos|freertos|zephyr|microcontroller|mcu|stm32|bare[\s-]?metal|autosar|can bus|linux kernel|device driver|bsp\b|iot\b|robotics|drone|ros\b|mechatronics|bring[\s-]?up|ecu\b|bios|uefi|bootloader|firmware)\b/.test(
      primary
    )
  ) {
    return "Embedded & Firmware";
  }
  if (
    /\b(electrical|electronics|power electronics|pcb|analog|rf\s|rf\b|antenna|bms\b|emc\b|emi\b|switchgear|substation|high voltage|power system|instrumentation|plc\b|scada|control system|circuit design|board bring|avionic|hardware safety|power amplifier|battery management|charging|inverter|motor control|harness|wiring)\b/.test(
      primary
    )
  ) {
    return "Electrical & Electronics";
  }
  if (
    /\b(ai\b|ml\b|machine learning|deep learning|nlp|llm|computer vision|data scien|data engineer|data analyst|analytics|bi analyst|research scientist|applied scientist|gen\s?ai)\b/.test(
      primary
    )
  ) {
    return "AI, Data & Analytics";
  }
  if (
    /\b(cybersecurity|infosec|appsec|soc analyst|iam\b|zero trust|devsecops|security engineer|network engineer|telecom|5g\b|optical|wi-fi|bluetooth|wireless|modem|routing|switching|packet|firewall)\b/.test(
      primary
    )
  ) {
    return "Cybersecurity & Networking";
  }
  if (
    /\b(software|developer|sde|swe|backend|frontend|full[\s-]?stack|mobile|ios\b|android|devops|sre\b|cloud|platform engineer|infrastructure|qa\b|sdet|compiler|systems engineer|test automation|programming|site reliability|solutions architect|engineer\s*(i|ii|iii|1|2|3|4))\b/.test(
      primary
    )
  ) {
    return "Software & CS";
  }
  if (
    /\b(hardware|mechanical|cad\b|cae\b|thermal|structural|manufacturing|industrial engineer|production|quality engineer|reliability|automotive|battery|aerospace|civil engineer|mechatronic|validation engineer|test engineer|lab technician|supplier quality)\b/.test(
      primary
    )
  ) {
    return "Hardware & Mechanical";
  }
  if (/\b(product manager|product owner|ux\b|ui\b|designer|graphic|creative|brand|animation|illustrator)\b/.test(primary)) {
    return "Product & Design";
  }
  if (/\b(sales|account executive|account manager|business development|marketing|growth|seo\b|content|social media|partnerships|communications|pr\b)\b/.test(primary)) {
    return "Sales, Marketing & Growth";
  }
  if (/\b(finance|accountant|accounting|audit|tax|legal|counsel|compliance|operations|supply chain|logistics|procurement|buyer|warehouse|hr\b|human resources|recruiter|talent|people ops|payroll|risk|fp&a|treasury|controller)\b/.test(primary)) {
    return "Finance, Legal & Ops";
  }
  if (/\b(biotech|pharma|clinical|chemist|chemistry|lab\b|laboratory|biology|microbio|medical|healthcare|nurse|doctor|regulatory|environmental|assay|toxicology|biomedical)\b/.test(full)) {
    return "Science, Biotech & Healthcare";
  }
  if (/\b(teacher|tutor|educator|curriculum|customer support|customer success|technical support|field service)\b/.test(primary)) {
    return "Education & Support";
  }

  return "Other";
}
