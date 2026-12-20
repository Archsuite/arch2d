const fs = require('fs');
const line = fs.readFileSync('D:/myCADapp/transcript_match.txt', 'utf8').trim();
if (!line) { console.log("Empty line"); process.exit(); }
const json = JSON.parse(line);
const replaceCall = json.tool_calls.find(t => t.function.name === 'multi_replace_file_content' || t.function.name === 'replace_file_content');
if (!replaceCall) { console.log("No replace call found"); process.exit(); }
const args = JSON.parse(replaceCall.function.arguments);
let content = args.ReplacementContent || "";
if (args.ReplacementChunks) {
    content = args.ReplacementChunks.map(c => c.ReplacementContent).join("\n\n");
}
const openingMatch = content.indexOf("else if (e.type === 'OPENING')");
if (openingMatch !== -1) {
    console.log(content.substring(openingMatch, openingMatch + 8000));
} else {
    console.log("No OPENING logic found in replacement content.");
}
