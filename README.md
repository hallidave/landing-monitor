# Dave's Landing Monitor

**Dave's Landing Monitor** is an in-game toolbar panel for Microsoft Flight Simulator that allows you to monitor your landing rate and other interesting statistics.

![Landing](/images/landing.png)

## Installing

Download the latest release, unzip, and copy the `hallidave-tool-landing` folder to your MSFS Community folder. Remove any old version before copying the new one.

## Building

This project is based on the [MSFS Avionics Framework](https://microsoft.github.io/msfs-avionics-mirror/2024/).

You will need Node, npm, and git installed before building. Full details on setting up your environment are available from the MSFS Avionics Framework site.

You also need to install the [MSFS 2024 SDK](https://docs.flightsimulator.com/msfs2024/html/1_Introduction/SDK_Overview.htm). The build for the Landing Monitor looks for the SDK directory identified by the `MSFS2024_SDK` environment variable. This variable should be set by the SDK installer (default `C:\MSFS 2024 SDK`).

Once everything is installed, execute the follow commands:

```
git clone https://github.com/hallidave/landing-monitor
cd landing-monitor
npm install
npm run package
npm run package:install
```

## Releasing

Releases need the [GitHub CLI](https://cli.github.com/) (`gh`), signed in. From a clean `main`:

```
npm version patch        # or minor / major: bumps the version, commits, and tags it
npm run package
npm run release          # add -- --draft to review the release notes before publishing
```

`npm run release` checks that the package was built from the tagged commit with the right version, zips it, pushes `main` and the tag, and creates the GitHub release with the zip attached.

## Debugging

You can view the console logs and other debugging information using the CoherentGT Debugger which ships with the MSFS 2024 SDK.

Look in `%MSFS2024_SDK%\Tools\CoherentGT Debugger` for the `Debugger.exe` file.

## Contributing

I'm open to feature requests and code contributions. Please file an issue for bugs, features, or code ideas.

### Localization

I have added support for localization. If you are able to provide translations for one of the supported languages, you can use the MSFS Localization Manager in the SDK to update the [panel.loc](/project/PackageSources/Localization/panel.loc) file.

You can find the MSFS Localization Manager project file `LandingMonitorProject.locProj` in the `project` folder. Consult the [SDK documentation](https://docs.flightsimulator.com/flighting/html/Additional_Information/Tools/MSFS_Localization_Manager.htm) for detailed instructions on how to load the project and use the tool.

## License

This code is made available under the MIT License. See [LICENSE](LICENSE) for details.
