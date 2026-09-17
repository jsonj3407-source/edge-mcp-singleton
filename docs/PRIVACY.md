# Edge MCP Bridge Privacy Policy

Effective date: September 1, 2026

Edge MCP Bridge connects Microsoft Edge to a locally installed Model Context Protocol (MCP) bridge so that the user can inspect and automate browser tabs, run user-configured workflows, and use related browser tools. This policy covers the Edge MCP Bridge browser extension and its companion local bridge package.

## Data the extension can process

Depending on the tool or workflow that the user chooses to run, Edge MCP Bridge can process:

- Browser tab information, visited URLs, page titles, and browser history.
- Website content such as text, links, images, screenshots, page structure, network request and response metadata, and data returned by user-requested page scripts.
- User activity needed for automation or recording, such as clicks, pointer positions, scrolling, keyboard input, navigation events, and form values.
- Bookmarks and downloads when the user explicitly invokes the corresponding tools.
- Workflow definitions, schedules, marked elements, extension settings, and connection status.
- Information visible on or entered into a website. Depending on the website selected by the user, this can include personally identifiable, authentication, financial, health, location, or communication data.

The extension processes this data only to perform an action requested by the user or an automation workflow configured by the user. The publisher does not use it for advertising, profiling, credit decisions, or unrelated purposes.

## Where data goes

The publisher does not operate a cloud service that receives browser data from Edge MCP Bridge. The extension communicates with the companion `edge-mcp-bridge` process through the browser's Native Messaging interface. That process exposes an MCP service on the local loopback interface (`127.0.0.1`) for the user's configured MCP client.

Results requested through MCP are returned to the MCP client selected and configured by the user. That client, including any AI service connected to it, can process or transmit the results under its own terms and privacy policy. Users should review the privacy practices of their MCP client and any connected AI provider.

Some tools and workflows can make network requests, navigate to websites, upload user-selected files, or execute scripts supplied by the user or the user's MCP client. These actions can transmit data to destinations selected by the user. Edge MCP Bridge does not independently choose those destinations.

## Local storage and retention

The extension stores settings, workflows, triggers, marked-element metadata, and related execution state in browser local storage or IndexedDB. User-requested screenshots, recordings, downloads, diagnostic reports, or temporary files can be written to the user's device. The companion bridge can keep local technical logs used for startup diagnostics.

Data remains on the user's device until it is deleted by the user, removed by the applicable browser or operating-system retention behavior, or removed when the extension or companion bridge is uninstalled. Temporary files can also be removed by the bridge's cleanup process.

## Data sharing and sale

The publisher does not sell user data. The publisher does not transfer user data to third parties except when the user explicitly directs the extension to interact with a website, local MCP client, connected AI service, or another user-selected destination as part of the extension's browser-automation purpose.

## Security

Communication between the extension and the companion bridge uses the browser's Native Messaging mechanism. The MCP endpoint binds to the local loopback interface rather than a public network interface. Native Messaging access is restricted to the extension identities listed by the installed host manifest. Users remain responsible for the security and privacy of websites, MCP clients, AI providers, scripts, workflows, and files they choose to use with the extension.

## User controls

Users control which browser actions and workflows are run. They can disconnect the local bridge, disable scheduled workflows, clear extension data through Microsoft Edge, revoke site access, disable or uninstall the extension, and uninstall the companion bridge. Users can also delete locally generated files through their operating system.

## Children's privacy

Edge MCP Bridge is a developer and browser-automation tool and is not directed to children.

## Changes

This policy may be updated when Edge MCP Bridge's data practices or functionality change. Material changes will be reflected in this document and its effective date.

## Contact

Questions or privacy requests can be submitted through the project's public issue tracker:

https://github.com/jsonj3407-source/edge-mcp-singleton/issues
