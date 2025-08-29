// Fix: To resolve compilation errors without affecting the main application's TXT-only logic,
// the unused ACCEPTED_FILE_TYPES import is removed. Local constants for DOCX and PPTX MIME types
// are defined and used within this service, making it self-contained.
const DOCX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const PPTX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

type TranslateFunction = (texts: string[]) => Promise<string[]>;

/**
 * Reads a file and returns its content as an ArrayBuffer.
 */
const readFileAsArrayBuffer = (file: File): Promise<ArrayBuffer> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = (error) => reject(error);
    reader.readAsArrayBuffer(file);
  });
};

/**
 * Processes the XML content of a DOCX or PPTX file part (e.g., document.xml or slide.xml).
 * It extracts text, translates it, and replaces the original text nodes.
 * @param xmlString The XML content as a string.
 * @param namespaceUri The XML namespace URI for the text elements.
 * @param localTagName The local name of the text tag (e.g., 't').
 * @param translateFunction The function to call for translation.
 * @returns The modified XML string with translated text.
 */
const processXmlContent = async (
  xmlString: string,
  namespaceUri: string,
  localTagName: 't',
  translateFunction: TranslateFunction
): Promise<string> => {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlString, "application/xml");

  const parserError = xmlDoc.getElementsByTagName("parsererror");
  if (parserError.length) {
    console.error("XML parsing error:", parserError[0].textContent);
    throw new Error("Failed to parse the document's internal XML structure.");
  }

  const textNodes = Array.from(xmlDoc.getElementsByTagNameNS(namespaceUri, localTagName));
  const originalTexts = textNodes.map(node => node.textContent || '');

  // Filter out empty/whitespace-only strings to avoid unnecessary API calls
  const nonEmptyTextsWithIndices = originalTexts
    .map((text, index) => ({ text, index }))
    .filter(({ text }) => text.trim() !== '');

  if (nonEmptyTextsWithIndices.length === 0) {
    return xmlString; // No text to translate
  }

  const textsToTranslate = nonEmptyTextsWithIndices.map(({ text }) => text);
  const translatedTexts = await translateFunction(textsToTranslate);
  
  if(translatedTexts.length !== textsToTranslate.length) {
    throw new Error("Translation service returned a mismatched number of translations.");
  }

  // Replace original text with translated text
  nonEmptyTextsWithIndices.forEach(({ index }, i) => {
    // Preserve space attribute if it exists (important for Word formatting)
    const parentNode = textNodes[index].parentNode;
    if (parentNode && parentNode.nodeName === 'w:r') {
        const firstChild = parentNode.firstChild;
        // Fix: Added 'instanceof Element' to ensure 'firstChild' is an element before accessing 'attributes'.
        if(firstChild && firstChild.nodeName === 'w:t' && firstChild instanceof Element) {
            const spaceAttr = firstChild.attributes.getNamedItem('xml:space');
            if(spaceAttr) {
                textNodes[index].setAttribute('xml:space', spaceAttr.value);
            }
        }
    }
    textNodes[index].textContent = translatedTexts[i];
  });

  const serializer = new XMLSerializer();
  return serializer.serializeToString(xmlDoc);
};


/**
 * Main function to translate a DOCX or PPTX file.
 * @param file The file to translate.
 * @param translateFunction The function that translates an array of strings.
 * @returns A promise that resolves to the translated file as a Blob.
 */
export const translateFile = async (file: File, translateFunction: TranslateFunction): Promise<Blob> => {
  const arrayBuffer = await readFileAsArrayBuffer(file);

  // The PizZip constructor might be on .default when loaded as a script
  const PizZipCtor = (window.PizZip && window.PizZip.default) || window.PizZip;
  if (typeof PizZipCtor !== 'function') {
    throw new Error('PizZip library is not loaded correctly.');
  }
  const zip = new PizZipCtor(arrayBuffer);

  if (file.type === DOCX_MIME_TYPE) {
    const docXmlPath = 'word/document.xml';
    const docXmlString = zip.file(docXmlPath)?.asText();
    if (!docXmlString) throw new Error('Invalid DOCX file: word/document.xml not found.');

    const newDocXmlString = await processXmlContent(
        docXmlString, 
        'http://schemas.openxmlformats.org/wordprocessingml/2006/main', 
        't', 
        translateFunction
    );
    zip.file(docXmlPath, newDocXmlString);

    return zip.generate({ type: 'blob', mimeType: DOCX_MIME_TYPE });

  } else if (file.type === PPTX_MIME_TYPE) {
    const slidePaths = Object.keys(zip.files).filter(path => path.startsWith('ppt/slides/slide') && path.endsWith('.xml'));

    for (const path of slidePaths) {
      const slideXmlString = zip.file(path)?.asText();
      if (!slideXmlString) continue;

      const newSlideXmlString = await processXmlContent(
        slideXmlString, 
        'http://schemas.openxmlformats.org/drawingml/2006/main', 
        't', 
        translateFunction
      );
      zip.file(path, newSlideXmlString);
    }
    return zip.generate({ type: 'blob', mimeType: PPTX_MIME_TYPE });

  } else {
    throw new Error('Unsupported file type.');
  }
};