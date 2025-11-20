sap.ui.define([], function () {
  "use strict";
  return {
   
    setTextColorStatus: function (sText) {
      
      if (this) {
        this.removeStyleClass("redText");
        this.removeStyleClass("textDefault");

        if (sText === "Payroll Locked") {
          this.addStyleClass("redText");
        } else {
          this.addStyleClass("textDefault");
        }
      }
      return sText; // The formatter doesn't return the class directly, but the text value.
    }
  };
}, true);