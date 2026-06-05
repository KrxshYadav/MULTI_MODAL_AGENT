'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';

async function convertFilesToDataURLs(files: FileList) {
  return Promise.all(
    Array.from(files).map(
      file =>
        new Promise<{
          type: 'file';
          mediaType: string;
          url: string;
          filename: string;
        }>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            resolve({
              type: 'file',
              mediaType: file.type,
              url: reader.result as string,
              filename: file.name,
            });
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        }),
    ),
  );
}

function FileChip({ name, mediaType }: { name: string; mediaType?: string }) {
  const isPdf = mediaType === 'application/pdf';
  return (
    <span className="flex w-fit items-center gap-1.5 px-2 py-1 text-sm border rounded-lg border-gray-300 bg-gray-100 text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
      {isPdf ? '📄' : '🖼️'} {name}
      <span className="text-xs uppercase text-gray-500 dark:text-gray-400">
        {isPdf ? 'PDF' : mediaType?.split('/')[1] ?? 'file'}
      </span>
    </span>
  );
}

export default function Chat() {
  const [input, setInput] = useState('');
  const [files, setFiles] = useState<FileList | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({
      api: '/api/chat',
    }),
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, status]);

  const busy = status === 'submitted' || status === 'streaming';

  return (
    <div className="flex flex-col h-dvh w-full max-w-2xl mx-auto px-4">
      <header className="py-3 border-b border-gray-200 dark:border-gray-800">
        <h1 className="text-sm font-semibold tracking-wide text-gray-700 dark:text-gray-300">
          Multi-Modal Agent
        </h1>
        <p className="text-xs text-gray-400 dark:text-gray-500">
          Ask questions about images and PDFs
        </p>
      </header>

      <main className="flex-1 overflow-y-auto py-4 space-y-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {messages.length === 0 && (
          <div className="h-full flex items-center justify-center text-sm text-gray-400 dark:text-gray-600">
            Attach an image or PDF and ask a question to get started.
          </div>
        )}

        {messages.map(m => (
          <div
            key={m.id}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-blue-600 text-white rounded-br-sm'
                  : 'bg-gray-100 text-gray-900 dark:bg-gray-900 dark:text-gray-100 border border-gray-200 dark:border-gray-800 rounded-bl-sm'
              }`}
            >
              {m.parts.map((part, index) => {
                if (part.type === 'text') {
                  if (m.role === 'assistant') {
                    return (
                      <div
                        key={`${m.id}-text-${index}`}
                        className="[&_ul]:list-disc [&_ol]:list-decimal [&_ul,&_ol]:pl-5 [&_p+p]:mt-2 [&_pre]:overflow-x-auto [&_pre]:bg-gray-200 dark:[&_pre]:bg-gray-800 [&_pre]:p-2 [&_pre]:rounded [&_pre]:my-2 [&_code]:text-xs"
                      >
                        <ReactMarkdown>{part.text}</ReactMarkdown>
                      </div>
                    );
                  }
                  return (
                    <span key={`${m.id}-text-${index}`} className="whitespace-pre-wrap">
                      {part.text}
                    </span>
                  );
                }
                if (part.type === 'file') {
                  return (
                    <div key={`${m.id}-file-${index}`} className="mt-1.5">
                      <FileChip
                        name={part.filename ?? 'attachment'}
                        mediaType={part.mediaType}
                      />
                    </div>
                  );
                }
                return null;
              })}
            </div>
          </div>
        ))}

        {busy && (
          <div className="flex justify-start">
            <div className="px-3 py-2 rounded-2xl rounded-bl-sm text-sm italic text-gray-400 dark:text-gray-500 border border-gray-200 dark:border-gray-800">
              {status === 'submitted' ? 'Thinking…' : 'Streaming…'}
            </div>
          </div>
        )}

        {error && (
          <div className="p-2 text-sm text-red-700 dark:text-red-400 whitespace-pre-wrap border border-red-300 dark:border-red-900 rounded-lg bg-red-50 dark:bg-red-950">
            ⚠️ {error.message}
          </div>
        )}

        <div ref={bottomRef} />
      </main>

      <form
        className="py-3 border-t border-gray-200 dark:border-gray-800 space-y-2"
        onSubmit={async event => {
          event.preventDefault();

          if (busy || (!input.trim() && !files?.length)) {
            return;
          }

          const fileParts =
            files && files.length > 0
              ? await convertFilesToDataURLs(files)
              : [];

          sendMessage({
            role: 'user',
            parts: [{ type: 'text', text: input }, ...fileParts],
          });

          setInput('');
          setFiles(undefined);

          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }
        }}
      >
        {files && files.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {Array.from(files).map(f => (
              <FileChip key={f.name} name={f.name} mediaType={f.type} />
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            onChange={event => {
              if (event.target.files) {
                setFiles(event.target.files);
              }
            }}
            multiple
            ref={fileInputRef}
          />
          <button
            type="button"
            title="Attach image or PDF"
            className="shrink-0 h-10 w-10 rounded-full border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-900"
            onClick={() => fileInputRef.current?.click()}
          >
            📎
          </button>
          <input
            className="flex-1 h-10 px-3 rounded-full border border-gray-300 dark:border-gray-700 bg-transparent text-sm outline-none focus:border-blue-500"
            value={input}
            placeholder="Ask something…"
            onChange={e => setInput(e.target.value)}
          />
          <button
            type="submit"
            disabled={busy || (!input.trim() && !files?.length)}
            className="shrink-0 h-10 px-4 rounded-full bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
