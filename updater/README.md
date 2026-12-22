# Watch updater

Edits the watch listings on your own computer. It never uploads anything itself.

**To make an update**

1. On the GitHub repo page choose **Code > Download ZIP** and extract it. Always start from a fresh download.
2. Open `updater/index.html` by double-clicking it.
3. Add, edit, reorder, mark as sold or delete watches.
4. Click **Create package**, then send the zip file to the site owner or propose it yourself.

**To propose it yourself (needs a free GitHub account)**

1. Extract the zip.
2. Click **Open GitHub** in the updater and sign in. If GitHub offers to fork the repo, accept.
3. Drag in the `assets` folder, click **Propose changes**, then **Create pull request**.

**To approve a pull request (site owner)**

Check **Files changed** first. An update made from an old download can undo a newer one, so look for changes nobody intended. Merging publishes it.

**To publish a package (site owner)**

1. Extract the zip and read `README.txt`, which lists every change.
2. In the repo choose **Add file > Upload files**, drag in the `assets` folder and commit.
3. The site updates in a minute or two.
