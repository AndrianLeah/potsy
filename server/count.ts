// The number every change gets, one for all: a phone asks for what is above the last one it has.

/** First in every step that writes what phones show: what the step writes takes the new number with REV. */
export const COUNT = "UPDATE counter SET rev = rev + 1"
export const REV = "(SELECT rev FROM counter)"
