# Aurora

A theme for Marp slides, and the check that shows if its text is readable.

## Language

**Slide type**:
The look of a whole slide: light, invert, lead, or lead and invert together.
_Avoid_: kind, variant

**Demo**:
The deck that shows every **slide type**, and every layout case that the theme styles on at least one of them.
_Avoid_: example deck, stress deck

**Contrast audit**:
The check of the **demo**, with each slide as every **slide type**, against the WCAG contrast levels. It passes only if
every **text run** is measured and readable.
_Avoid_: contrast test, linter

**Text run**:
A piece of text in one style that the **contrast audit** judges as one. The page number is one too.
_Avoid_: string, text node

**Decoration**:
A sign without a letter or a digit that the theme adds, such as a bullet or a quote mark. The **contrast audit** does
not judge it.
_Avoid_: ornament

**Not measured**:
A **text run** that the **contrast audit** cannot judge, because it runs off its slide. It counts as a failure.
_Avoid_: skipped, ignored
