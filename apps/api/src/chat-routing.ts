const workAction = /\b(?:fix|build|implement|design|debug|refactor|deploy|install|run|open|test|capture|launch|register|pair|connect|disconnect|search|find|research|analy[sz]e|review|summari[sz]e|study plan|practice questions|exam plan)\b/i;
const artifactAction = /\b(?:create|make|write|edit|update|change|add|remove|delete|generate|draft)\b/i;
const artifactTarget = /\b(?:repo|repository|code|website|web app|app|page|component|footer|bug|feature|file|readme|documentation|script|endpoint|api|route|button|database|test|study plan|practice questions|wireframe|logo|image|team|agent)\b/i;
const adviceQuestion = /^(?:what|why|who|when|where|which|explain\b|tell me about\b|how\s+(?:do i|can i|to|does|is|are|should i)\b)/i;
const workspaceDataTerm = /\b(?:workspace|owner|conversation|conversations|team|teams|agent|agents|people|accounts?|task|tasks|workload|availability|status|skill|skills|provider|providers|manager|settings?|configuration|instructions?|limits?|telegram|memory|memories|kaj|manush|teamgulo|agentgulo|skillgulo|settinggulo)\b/i;
const workspaceEmailQuestion = /(?:\b(?:owner|account|workspace|configured)\b.{0,30}\bemail\b|\bemail\b.{0,30}\b(?:owner|account|workspace|configured)\b|amar.{0,24}email|email.{0,24}amar)/i;
const workspaceInfoCue = /\b(?:how many|count|list|show|what|which|who|is there|are there|do we have|have we|connected|configured|available|free|busy|working|assigned|active|queued|running|status|workload|read|see|access|know|details|overview|information|info|tell me|can you see|koyta|koto|kon|konta|kake|kara|ache|ase|ki|korse|korche|cholche|kaj kore)\b/i;
const workspaceStatusQuestion = /(?:\b(?:team|teams|agent|agents|task|tasks|workload|availability|status)\b.{0,80}\b(?:free|busy|available|working|assigned|active|queued|doing|running|status|workload|team|agent|task|work)\b)|(?:\b(?:which|what|who|how many|is there|are there|do we have|kon|konta|kake|ke|kara|koyta|koto)\b.{0,80}\b(?:team|teams|agent|agents|task|tasks|busy|free|available|working|kaj|assign|asine|ache|ase)\b)|(?:\b(?:team|agent|task)\b.{0,30}\b(?:ache|ase|free|busy|available|korse|korche)\b)/i;
const informationGatheringRequest = /\b(?:give me|provide me|find me|get me|look up|collect|gather|list|share with me|can you find|can you provide|can you get|need a list of|dao|den|khuj(?:e)?|ber kore|jogaro kore|lagbe)\b|দাও|দিন|খুঁজে|বের করে|জোগাড়|লাগবে/i;
const informationSubject = /\b(?:email(?:s)?|contact(?:s)?|phone numbers?|addresses|doctors?|hospitals?|clinics?|companies|people|sources|prices|opening hours|options|examples|restaurants|hotels|products|services)\b|ইমেইল|ডাক্তার|হাসপাতাল|ফোন নম্বর/i;
const externalLookupQuestion = /^(?:what|who|which|where|how many)\b.{0,160}(?:email(?:s)?|contact(?:s)?|phone numbers?|addresses|doctors?|hospitals?|clinics?|companies|people|sources|prices|opening hours|restaurants|hotels)\b/i;

export function isWorkspaceStatusQuestion(message: string): boolean {
  const text = message.trim();
  return workspaceStatusQuestion.test(text) || (workspaceDataTerm.test(text) && workspaceInfoCue.test(text)) || (workspaceEmailQuestion.test(text) && workspaceInfoCue.test(text));
}

export function isDirectManagerMessage(message: string): boolean {
  const text = message.trim();
  if (isWorkspaceStatusQuestion(text)) return true;
  // Treat requests to gather real-world information as work even when the
  // owner never uses the word “research”. This is only the offline fallback;
  // the configured Manager makes the semantic decision in normal operation.
  if (informationGatheringRequest.test(text) && informationSubject.test(text)) return false;
  if (externalLookupQuestion.test(text)) return false;
  if (adviceQuestion.test(text)) return true;
  if (workAction.test(text)) return false;
  if (artifactAction.test(text) && artifactTarget.test(text)) return false;
  return true;
}
