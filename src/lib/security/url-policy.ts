export const MAX_IMAGE_URL_LENGTH = 2048;

const controlCharacterPattern = /[\u0000-\u001f\u007f]/;
const explicitSchemePattern = /^[a-z][a-z\d+.-]*:/i;
const markdownEntityValues: Record<string, string> = {
  NewLine: "\n",
  Tab: "\t",
  amp: "&",
  bsol: "\\",
  colon: ":",
  hyphen: "-",
  period: ".",
  plus: "+",
  sol: "/",
};

function hasSafeUrlShape(value: string) {
  return (
    value.length <= MAX_IMAGE_URL_LENGTH &&
    !controlCharacterPattern.test(value) &&
    !/\s/.test(value) &&
    !/[<>"']/.test(value) &&
    !value.includes("\\")
  );
}

function isAbsoluteHttpsUrl(value: string) {
  if (!/^https:\/\//i.test(value)) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function isAllowedCoverImageUrl(
  value: string | null | undefined,
) {
  const destination = typeof value === "string" ? value.trim() : "";

  if (!destination) {
    return true;
  }

  return hasSafeUrlShape(destination) && isAbsoluteHttpsUrl(destination);
}

export function isAllowedMarkdownImageDestination(value: string) {
  const destination = value.trim();

  if (!destination || !hasSafeUrlShape(destination)) {
    return false;
  }

  if (destination.startsWith("//")) {
    return false;
  }

  if (explicitSchemePattern.test(destination)) {
    return isAbsoluteHttpsUrl(destination);
  }

  return true;
}

function maskRange(characters: string[], start: number, end: number) {
  for (let index = start; index < end; index += 1) {
    if (characters[index] !== "\n" && characters[index] !== "\r") {
      characters[index] = " ";
    }
  }
}

function isEscaped(value: string, index: number) {
  let slashCount = 0;

  for (let cursor = index - 1; cursor >= 0 && value[cursor] === "\\"; cursor -= 1) {
    slashCount += 1;
  }

  return slashCount % 2 === 1;
}

function maskFencedCode(markdown: string) {
  const characters = markdown.split("");
  const lines = markdown.split("\n");
  let offset = 0;
  let openFence: { character: "`" | "~"; length: number } | null = null;

  for (const line of lines) {
    const fenceMatch = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    let isFenceLine = false;

    if (!openFence && fenceMatch) {
      const marker = fenceMatch[1];
      const info = fenceMatch[2];

      if (marker[0] === "~" || !info.includes("`")) {
        openFence = {
          character: marker[0] as "`" | "~",
          length: marker.length,
        };
        isFenceLine = true;
      }
    } else if (openFence) {
      const closingMatch = line.match(/^ {0,3}(`+|~+)[ \t]*$/);

      if (
        closingMatch &&
        closingMatch[1][0] === openFence.character &&
        closingMatch[1].length >= openFence.length
      ) {
        isFenceLine = true;
        maskRange(characters, offset, offset + line.length);
        openFence = null;
      }
    }

    if (openFence || isFenceLine) {
      maskRange(characters, offset, offset + line.length);
    }

    offset += line.length + 1;
  }

  return characters.join("");
}

function maskInlineCode(markdown: string) {
  const characters = markdown.split("");

  for (let index = 0; index < markdown.length; index += 1) {
    if (markdown[index] !== "`" || isEscaped(markdown, index)) {
      continue;
    }

    let markerLength = 1;

    while (markdown[index + markerLength] === "`") {
      markerLength += 1;
    }

    let closingIndex = index + markerLength;

    while (closingIndex < markdown.length) {
      if (markdown[closingIndex] !== "`") {
        closingIndex += 1;
        continue;
      }

      let closingLength = 1;

      while (markdown[closingIndex + closingLength] === "`") {
        closingLength += 1;
      }

      if (closingLength === markerLength) {
        maskRange(
          characters,
          index,
          closingIndex + closingLength,
        );
        index = closingIndex + closingLength - 1;
        break;
      }

      closingIndex += closingLength;
    }
  }

  return characters.join("");
}

function maskCode(markdown: string) {
  return maskInlineCode(maskFencedCode(markdown));
}

function findClosingDelimiter(
  value: string,
  openingIndex: number,
  opening: "[" | "(",
  closing: "]" | ")",
) {
  let depth = 1;

  for (let index = openingIndex + 1; index < value.length; index += 1) {
    if (isEscaped(value, index)) {
      continue;
    }

    if (value[index] === opening) {
      depth += 1;
    } else if (value[index] === closing) {
      depth -= 1;

      if (depth === 0) {
        return index;
      }
    }
  }

  return -1;
}

function isAsciiPunctuation(value: string) {
  const code = value.charCodeAt(0);
  return (
    (code >= 33 && code <= 47) ||
    (code >= 58 && code <= 64) ||
    (code >= 91 && code <= 96) ||
    (code >= 123 && code <= 126)
  );
}

function decodeNumericEntity(match: string, hexadecimal: string, decimal: string) {
  const codePoint = Number.parseInt(hexadecimal || decimal, hexadecimal ? 16 : 10);

  if (
    !Number.isInteger(codePoint) ||
    codePoint <= 0 ||
    codePoint > 0x10ffff ||
    (codePoint >= 0xd800 && codePoint <= 0xdfff)
  ) {
    return "\ufffd";
  }

  return String.fromCodePoint(codePoint);
}

function normalizeMarkdownDestination(value: string) {
  let unescaped = "";

  for (let index = 0; index < value.length; index += 1) {
    if (
      value[index] === "\\" &&
      value[index + 1] &&
      isAsciiPunctuation(value[index + 1])
    ) {
      unescaped += value[index + 1];
      index += 1;
    } else {
      unescaped += value[index];
    }
  }

  return unescaped
    .replace(/&#(?:[xX]([\da-fA-F]+)|(\d+));/g, decodeNumericEntity)
    .replace(/&([A-Za-z]+);/g, (match, name: string) =>
      Object.hasOwn(markdownEntityValues, name)
        ? markdownEntityValues[name]
        : match,
    );
}

function hasValidOptionalTitle(value: string) {
  if (!value) {
    return true;
  }

  const opening = value[0];
  const closing = opening === "(" ? ")" : opening;

  if (!["\"", "'", "("].includes(opening) || value.at(-1) !== closing) {
    return false;
  }

  for (let index = 1; index < value.length - 1; index += 1) {
    if (value[index] === closing && !isEscaped(value, index)) {
      return false;
    }
  }

  return true;
}

function parseDestinationAndTitle(value: string) {
  const input = value.trim();

  if (!input) {
    return null;
  }

  if (input.startsWith("<")) {
    let closingIndex = -1;

    for (let index = 1; index < input.length; index += 1) {
      if (input[index] === ">" && !isEscaped(input, index)) {
        closingIndex = index;
        break;
      }
    }

    if (closingIndex === -1) {
      return null;
    }

    const title = input.slice(closingIndex + 1).trim();

    if (!hasValidOptionalTitle(title)) {
      return null;
    }

    return normalizeMarkdownDestination(input.slice(1, closingIndex));
  }

  let depth = 0;
  let destinationEnd = input.length;

  for (let index = 0; index < input.length; index += 1) {
    if (isEscaped(input, index)) {
      continue;
    }

    if (/\s/.test(input[index]) && depth === 0) {
      destinationEnd = index;
      break;
    }

    if (input[index] === "(") {
      depth += 1;
    } else if (input[index] === ")") {
      if (depth === 0) {
        return null;
      }

      depth -= 1;
    }
  }

  if (depth !== 0) {
    return null;
  }

  const destination = input.slice(0, destinationEnd);
  const title = input.slice(destinationEnd).trim();

  if (!destination || !hasValidOptionalTitle(title)) {
    return null;
  }

  return normalizeMarkdownDestination(destination);
}

function normalizeReferenceLabel(value: string) {
  return normalizeMarkdownDestination(value)
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function collectReferenceDefinitions(markdown: string) {
  const definitions = new Map<string, Array<string | null>>();

  for (const line of markdown.split("\n")) {
    const match = line.replace(/\r$/, "").match(/^ {0,3}\[([^\]\n]+)\]:[ \t]*(.*)$/);

    if (!match) {
      continue;
    }

    const label = normalizeReferenceLabel(match[1]);
    const destination = parseDestinationAndTitle(match[2]);
    const existing = definitions.get(label) ?? [];

    existing.push(destination);
    definitions.set(label, existing);
  }

  return definitions;
}

export function hasOnlyAllowedMarkdownImageDestinations(markdown: string) {
  const codeMaskedMarkdown = maskCode(markdown);
  const definitions = collectReferenceDefinitions(codeMaskedMarkdown);
  const referencedLabels = new Set<string>();

  for (let index = 0; index < codeMaskedMarkdown.length; index += 1) {
    if (
      codeMaskedMarkdown[index] !== "!" ||
      codeMaskedMarkdown[index + 1] !== "[" ||
      isEscaped(codeMaskedMarkdown, index)
    ) {
      continue;
    }

    const altClosingIndex = findClosingDelimiter(
      codeMaskedMarkdown,
      index + 1,
      "[",
      "]",
    );

    if (altClosingIndex === -1) {
      continue;
    }

    const alt = codeMaskedMarkdown.slice(index + 2, altClosingIndex);
    const nextCharacter = codeMaskedMarkdown[altClosingIndex + 1];

    if (nextCharacter === "(") {
      const destinationClosingIndex = findClosingDelimiter(
        codeMaskedMarkdown,
        altClosingIndex + 1,
        "(",
        ")",
      );

      if (destinationClosingIndex === -1) {
        return false;
      }

      const destination = parseDestinationAndTitle(
        codeMaskedMarkdown.slice(
          altClosingIndex + 2,
          destinationClosingIndex,
        ),
      );

      if (
        !destination ||
        !isAllowedMarkdownImageDestination(destination)
      ) {
        return false;
      }

      index = destinationClosingIndex;
      continue;
    }

    if (nextCharacter === "[") {
      const referenceClosingIndex = findClosingDelimiter(
        codeMaskedMarkdown,
        altClosingIndex + 1,
        "[",
        "]",
      );

      if (referenceClosingIndex !== -1) {
        const explicitLabel = codeMaskedMarkdown.slice(
          altClosingIndex + 2,
          referenceClosingIndex,
        );
        referencedLabels.add(
          normalizeReferenceLabel(explicitLabel || alt),
        );
        index = referenceClosingIndex;
        continue;
      }
    }

    referencedLabels.add(normalizeReferenceLabel(alt));
    index = altClosingIndex;
  }

  for (const label of referencedLabels) {
    const destinations = definitions.get(label);

    if (!destinations) {
      continue;
    }

    if (
      destinations.some(
        (destination) =>
          !destination ||
          !isAllowedMarkdownImageDestination(destination),
      )
    ) {
      return false;
    }
  }

  return true;
}
