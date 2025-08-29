import React, { useState, useCallback, useMemo } from 'react';
import type { InputMode } from './types';
import { translateText } from './services/geminiService';
import { ACCEPTED_FILE_TYPES, MAX_FILE_SIZE_MB } from './constants';
import { Loader } from './components/Loader';
import { UploadIcon, FileIcon, TextIcon, SwapIcon, DownloadIcon } from './components/Icons';

const App: React.FC = () => {
  const [inputMode, setInputMode] = useState<InputMode>('text');
  const [inputText, setInputText] = useState<string>('');
  const [outputText, setOutputText] = useState<string>('');
  const [inputFile, setInputFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showDownloadPrompt, setShowDownloadPrompt] = useState(false);

  const acceptedMimeTypes = useMemo(() => Object.values(ACCEPTED_FILE_TYPES).join(','), []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        setError(`File size exceeds the ${MAX_FILE_SIZE_MB}MB limit.`);
        setInputFile(null);
        return;
      }
      if (!Object.values(ACCEPTED_FILE_TYPES).includes(file.type)) {
        setError('Invalid file type. Please upload a TXT file.');
        setInputFile(null);
        return;
      }
      setError(null);
      setInputFile(file);
      setShowDownloadPrompt(false);
    }
  };

  const resetState = () => {
    setError(null);
    setOutputText('');
    setShowDownloadPrompt(false);
  };

  const handleTranslate = useCallback(async () => {
    resetState();
    setIsLoading(true);

    try {
      if (inputMode === 'text') {
        if (!inputText.trim()) {
          setError('Please enter text to translate.');
          setIsLoading(false);
          return;
        }
        const translated = await translateText(inputText);
        setOutputText(translated);
      } else {
        if (!inputFile) {
          setError('Please select a file to translate.');
          setIsLoading(false);
          return;
        }

        const outputFileName = `bengali_${inputFile.name}`;
        
        const textContent = await inputFile.text();
        if (!textContent.trim()) {
          throw new Error('The TXT file is empty or contains only whitespace.');
        }
        const translatedText = await translateText(textContent);
        const translatedBlob = new Blob([translatedText], { type: 'text/plain;charset=utf-8' });
        
        window.saveAs(translatedBlob, outputFileName);
        setShowDownloadPrompt(true);
      }
    } catch (e) {
      console.error(e);
      setError(`An error occurred during translation. Please try again. Details: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setIsLoading(false);
    }
  }, [inputMode, inputText, inputFile]);

  const canTranslate = useMemo(() => {
    if (isLoading) return false;
    if (inputMode === 'text') return inputText.trim().length > 0;
    return inputFile !== null;
  }, [isLoading, inputMode, inputText, inputFile]);


  const Header = () => (
    <header className="text-center p-4 md:p-6">
      <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-cyan-400">
        Text/File Translator
      </h1>
      <p className="mt-3 text-lg text-slate-400 max-w-2xl mx-auto">
        Instantly translate English text and TXT files to Bengali.
      </p>
    </header>
  );

  const InputTabs = () => (
    <div className="flex justify-center bg-slate-800/50 p-1 rounded-lg max-w-sm mx-auto">
        <button
          onClick={() => { setInputMode('text'); setInputFile(null); resetState(); }}
          className={`w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors focus:outline-none ${inputMode === 'text' ? 'bg-indigo-600 text-white shadow' : 'text-slate-300 hover:bg-slate-700'}`}
        >
          <TextIcon /> Text
        </button>
        <button
          onClick={() => { setInputMode('file'); setInputText(''); resetState(); }}
          className={`w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors focus:outline-none ${inputMode === 'file' ? 'bg-indigo-600 text-white shadow' : 'text-slate-300 hover:bg-slate-700'}`}
        >
          <FileIcon fileType="TXT" /> File
        </button>
    </div>
  );
  
  const FileInputArea = () => (
    <div className="w-full">
      <label htmlFor="file-upload" className="relative cursor-pointer flex flex-col items-center justify-center w-full h-48 border-2 border-slate-600 border-dashed rounded-lg bg-slate-800/50 hover:bg-slate-800 transition-colors">
        <div className="flex flex-col items-center justify-center pt-5 pb-6">
          <UploadIcon />
          <p className="mb-2 text-sm text-slate-400"><span className="font-semibold">Click to upload</span> or drag and drop</p>
          <p className="text-xs text-slate-500">TXT (MAX. {MAX_FILE_SIZE_MB}MB)</p>
        </div>
        <input id="file-upload" type="file" className="hidden" onChange={handleFileChange} accept={acceptedMimeTypes} />
      </label>
      {inputFile && (
        <div className="mt-4 flex items-center justify-between p-3 rounded-lg bg-slate-800 text-sm">
          <div className="flex items-center gap-3">
            <FileIcon fileType={inputFile.type} />
            <span className="font-medium text-slate-300 truncate">{inputFile.name}</span>
          </div>
          <button onClick={() => setInputFile(null)} className="text-slate-500 hover:text-red-400 transition-colors">&times;</button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-900 font-sans p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto">
        <Header />
        <main className="mt-8">
          <InputTabs />
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            {/* Input Card */}
            <div className="bg-slate-800/50 rounded-xl p-6 flex flex-col gap-4 shadow-lg border border-slate-700">
              <div className="flex justify-between items-center">
                <h2 className="font-semibold text-lg text-slate-300">English (Source)</h2>
              </div>
              {inputMode === 'text' ? (
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Enter English text here..."
                  className="w-full h-48 p-3 bg-slate-900/70 border border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none transition"
                />
              ) : (
                <FileInputArea />
              )}
            </div>

            {/* Output Card */}
            <div className="bg-slate-800/50 rounded-xl p-6 flex flex-col gap-4 shadow-lg border border-slate-700 min-h-[296px]">
              <div className="flex justify-between items-center">
                <h2 className="font-semibold text-lg text-slate-300">Bengali (Translated)</h2>
              </div>
              <div className="w-full h-48 flex items-center justify-center p-3 bg-slate-900/70 border border-slate-700 rounded-lg relative">
                {isLoading ? (
                  <div className="flex flex-col items-center gap-2">
                     <Loader />
                     <span className="text-slate-400 text-sm">Translating...</span>
                  </div>
                ) : error ? (
                  <p className="text-red-400 text-center text-sm">{error}</p>
                ) : inputMode === 'text' && outputText ? (
                  <textarea
                    value={outputText}
                    readOnly
                    className="w-full h-full bg-transparent border-none rounded-lg focus:outline-none resize-none"
                  />
                ) : showDownloadPrompt ? (
                    <div className="flex flex-col items-center text-center gap-2">
                        <DownloadIcon />
                        <p className="text-green-400 font-semibold">Success!</p>
                        <p className="text-slate-400 text-sm">Your translated file has started downloading.</p>
                    </div>
                ) : (
                  <p className="text-slate-500">Translation will appear here.</p>
                )}
              </div>
            </div>
          </div>
          
          <div className="mt-6 flex justify-center">
              <button
                onClick={handleTranslate}
                disabled={!canTranslate}
                className="flex items-center gap-2 bg-indigo-600 text-white font-semibold py-3 px-8 rounded-lg shadow-md hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105"
              >
                <SwapIcon />
                Translate to Bengali
              </button>
            </div>

        </main>
      </div>
    </div>
  );
};

export default App;
