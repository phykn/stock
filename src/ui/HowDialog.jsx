import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import Close from "@mui/icons-material/Close";
import { CRITERIA } from "./parts.jsx";
import { criteriaTexts, excludedLines, footnote, howLines } from "./texts.js";

/** 순위를 어떻게 매겼는지. 첫 화면에서는 숨겨 두고 ⓘ를 누르면 보여요. */
export default function HowDialog({ open, onClose, result, topCount }) {
  const texts = criteriaTexts(result);
  const excluded = excludedLines(result);
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="how-title">
      <DialogTitle id="how-title" sx={{ pr: 7 }}>
        순위는 이렇게 매겼어요
        <IconButton aria-label="닫기" onClick={onClose} sx={{ position: "absolute", right: 12, top: 12 }}>
          <Close />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <List disablePadding>
          {CRITERIA.map(({ key, Icon }) => (
            <ListItem key={key} disableGutters alignItems="flex-start">
              <ListItemIcon sx={{ minWidth: 40, mt: 0.5 }}>
                <Icon aria-hidden="true" />
              </ListItemIcon>
              <ListItemText primary={texts[key].title} secondary={texts[key].body} />
            </ListItem>
          ))}
        </List>
        <Typography component="ul" variant="body2" color="text.secondary" sx={{ pl: 2.5, mt: 1, "& li": { mb: 0.75 } }}>
          {howLines(result, topCount).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </Typography>
        {excluded.length > 0 && (
          <>
            <Typography variant="subtitle2" component="h3" sx={{ mt: 2 }}>
              순위에 넣지 않은 ETF
            </Typography>
            <Typography component="ul" variant="body2" color="text.secondary" sx={{ pl: 2.5, mt: 0.5 }}>
              {excluded.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </Typography>
          </>
        )}
        <Typography variant="body2" sx={{ mt: 2, fontWeight: 700 }}>
          {footnote(result)}
        </Typography>
      </DialogContent>
    </Dialog>
  );
}
