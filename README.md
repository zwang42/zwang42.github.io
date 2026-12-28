# Personal website

A one-screen poster with a bio, experience, and an interactive ink-stippled reward landscape. Publications and projects sections are ready to uncomment in `index.html`. The site uses plain HTML, CSS, and a small dependency-free script, and is ready for GitHub Pages.

## Customize

- In `index.html`, replace the name, page title, meta description, bio, and sample entries. Duplicate an experience row or work entry to add another item.
- Replace contact and resource labels with links as you add destinations. For example, change `<li>Email</li>` to `<li><a href="mailto:you@example.com">Email</a></li>` and remove any unused labels.
- To add a thumbnail, place the image in an `images/` folder and insert `<img class="work-thumbnail" src="images/project.jpg" alt="Describe what the image shows" loading="lazy">` before the text `div` inside a work entry. Use descriptive alternative text and keep image paths relative.
- Edit the custom properties at the top of `styles.css` to change the palette or fonts. Text is written in normal case and lowercased by `text-transform` on `body`.
- `landscape.js` draws the landscape. Edit `PEAKS` to move or resize the hills; colors come from `styles.css`.

The type stack uses installed Avenir Next fonts when available and includes a local copy of Manrope for Latin text. [Manrope license](fonts/manrope-OFL.txt)

## Preview locally

From the repository root, run:

```sh
python -m http.server --bind 127.0.0.1 8000
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) and refresh after edits.

## Publish on GitHub Pages

1. Push `main` to a public repository named `<username>.github.io` for a site at `https://<username>.github.io/`. If you use another repository name, the site URL will include that name as a path.
2. In the repository’s **Settings → Pages**, choose **Deploy from a branch** and select **main** and **/(root)**. Save the setting.
3. Open the live URL shown in Pages once the deployment succeeds. Future pushes to `main` update the site.

See the [GitHub Pages quickstart](https://docs.github.com/en/pages/quickstart) for more details.
