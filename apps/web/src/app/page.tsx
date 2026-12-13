// Static hosting: "/" forwards to the default language.
export default function Index() {
  return (
    <html lang="uz">
      <head>
        <meta httpEquiv="refresh" content="0; url=/uz/" />
        <title>SARANJOM</title>
      </head>
      <body>
        <a href="/uz/">SARANJOM</a>
      </body>
    </html>
  );
}
