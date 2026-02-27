import OpenAI from "openai";
import { execSync } from "node:child_process";
import "dotenv/config";
import z from "zod";
import { zodTextFormat } from "openai/helpers/zod";
import scrape from "website-scraper";
import path from "node:path";
import fs from "node:fs";

const DIRECTORY_PATH = "./scrape";
async function scrapeWebsite(urls = "") {
  if (urls) {
    const folderName = urls.split("//")[1];
    const output = await scrape({
      urls,
      directory: path.join(DIRECTORY_PATH, folderName),
    });
  }
}
async function deleteScrapped(urls = "") {
  if (urls) {
    const directoryPath = path.join(DIRECTORY_PATH, urls.split("//")[1]);
    await fs.promises.rm(directoryPath, { recursive: true, force: true });
  }
}

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const outputSchema = z.object({
  finalOutput: z.boolean().describe("if this is the last message of chat"),
  type: z.enum(["tool_call", "text"]).describe("what kind of output this is "),
  text_content: z
    .string()
    .optional()
    .nullable()
    .describe("text content if type is text"),
  tool_call: z
    .object({
      tool_name: z.string().describe("name of the tool"),
      params: z.array(z.string()),
    })
    .optional()
    .nullable()
    .describe("params if tool call "),
});

function executeComand(cmd = "") {
  const result = execSync(cmd);
  return result.toString();
}

const functionMapping = {
  executeComand,
};

const SYSTEM_PROMPT = `
you are an ai assistant who is helpful and expert in all the user task ask .
you have ability to work and has capabulity to figure out what is happening and why is it necessary ,

TOOLS AVAILABLE:
- executeComand(comand:string):Output from the comand

you can use executeComand to excute any comand on user's machine.

`;

const messages = [
  {
    role: "system",
    content: SYSTEM_PROMPT,
  },
];

export async function run(query = "") {
  messages.push({ role: "user", content: query });
  while (true) {
    try {
      const response = await client.responses.parse({
        model: "gpt-4o-mini",
        text: {
          format: zodTextFormat(outputSchema, "output"),
        },
        input: messages,
      });

      const parsedOutput = response.output_parsed;
      messages.push({ role: "assistant", content: response.output_text });
      switch (parsedOutput.type) {
        case "tool_call":
          {
            if (parsedOutput.tool_call) {
              const { tool_name, params } = parsedOutput.tool_call;
              console.log(`[TOOL_CALL] ${tool_name}:${params}`);
              if (functionMapping[tool_name]) {
                const toolOutput = functionMapping[tool_name](...params);
                console.log(`[TOOL_OUTPUT] ${tool_name} , ${toolOutput}`);
                messages.push({
                  role: "developer",
                  content: JSON.stringify({ tool_name, params, toolOutput }),
                });
              }
            }
          }
          break;

        case "text":
          {
            console.log(`[TEXT] ${parsedOutput.text_content}`);
          }
          break;
      }
      console.log("[AGENET SAYS] ", JSON.stringify(response.output_parsed));
      if (parsedOutput.finalOutput) {
        return messages;
      }
    } catch (error) {
      messages.push({ role: "developer", content: error });
    }
  }
}

run("maek a folder name new");

// console.log(executeComand("ls"));

// scrapeWebsite("https://skills.sh/");

// deleteScrapped("https://skills.sh/");
