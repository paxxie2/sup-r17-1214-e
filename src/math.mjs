export const add = (a, b) => a + b;

const isAsciiDigit = (char) => char >= '0' && char <= '9';

const isAsciiLetter = (char) =>
  (char >= 'a' && char <= 'z') || (char >= 'A' && char <= 'Z');

const isIdentifierChar = (char) =>
  isAsciiDigit(char) || isAsciiLetter(char) || char === '-';

const isAllDigits = (part) => {
  if (part.length === 0) return false;
  for (let index = 0; index < part.length; index += 1) {
    if (!isAsciiDigit(part[index])) return false;
  }
  return true;
};

const hasOnlyIdentifierChars = (part) => {
  if (part.length === 0) return false;
  for (let index = 0; index < part.length; index += 1) {
    if (!isIdentifierChar(part[index])) return false;
  }
  return true;
};

const hasLeadingZero = (part) => part.length > 1 && part[0] === '0';

const parseIdentifiers = (text, allowLeadingZeroes) => {
  const parts = text.split('.');
  for (const part of parts) {
    if (!hasOnlyIdentifierChars(part)) return null;
    if (!allowLeadingZeroes && isAllDigits(part) && hasLeadingZero(part)) {
      return null;
    }
  }
  return parts;
};

const parseCore = (text) => {
  const parts = text.split('.');
  if (parts.length !== 3) return null;
  for (const part of parts) {
    if (!isAllDigits(part)) return null;
    if (hasLeadingZero(part)) return null;
  }
  return parts;
};

const parseRelease = (value) => {
  if (typeof value !== 'string') return null;

  let head = value;
  let buildText = null;
  const plusIndex = value.indexOf('+');
  if (plusIndex !== -1) {
    head = value.slice(0, plusIndex);
    buildText = value.slice(plusIndex + 1);
    if (buildText.indexOf('+') !== -1) return null;
  }

  let coreText = head;
  let prereleaseText = null;
  const hyphenIndex = head.indexOf('-');
  if (hyphenIndex !== -1) {
    coreText = head.slice(0, hyphenIndex);
    prereleaseText = head.slice(hyphenIndex + 1);
  }

  const core = parseCore(coreText);
  if (core === null) return null;

  const prerelease =
    prereleaseText === null ? [] : parseIdentifiers(prereleaseText, false);
  if (prerelease === null) return null;

  if (buildText !== null && parseIdentifiers(buildText, true) === null) {
    return null;
  }

  return { core, prerelease };
};

const compareNumericText = (left, right) => {
  if (left.length !== right.length) return left.length < right.length ? -1 : 1;
  if (left === right) return 0;
  return left < right ? -1 : 1;
};

const comparePrerelease = (left, right) => {
  const shared = Math.min(left.length, right.length);
  for (let index = 0; index < shared; index += 1) {
    const leftPart = left[index];
    const rightPart = right[index];
    if (leftPart === rightPart) continue;
    const leftIsNumeric = isAllDigits(leftPart);
    const rightIsNumeric = isAllDigits(rightPart);
    if (leftIsNumeric && rightIsNumeric) {
      return compareNumericText(leftPart, rightPart);
    }
    if (leftIsNumeric !== rightIsNumeric) return leftIsNumeric ? -1 : 1;
    return leftPart < rightPart ? -1 : 1;
  }
  if (left.length === right.length) return 0;
  return left.length < right.length ? -1 : 1;
};

export const compareRelease = (left, right) => {
  const parsedLeft = parseRelease(left);
  const parsedRight = parseRelease(right);
  if (parsedLeft === null || parsedRight === null) return null;

  for (let index = 0; index < 3; index += 1) {
    const result = compareNumericText(
      parsedLeft.core[index],
      parsedRight.core[index],
    );
    if (result !== 0) return result;
  }

  const leftPrerelease = parsedLeft.prerelease;
  const rightPrerelease = parsedRight.prerelease;
  if (leftPrerelease.length === 0 && rightPrerelease.length === 0) return 0;
  if (leftPrerelease.length === 0) return 1;
  if (rightPrerelease.length === 0) return -1;
  return comparePrerelease(leftPrerelease, rightPrerelease);
};
