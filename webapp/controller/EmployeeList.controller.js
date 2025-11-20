sap.ui.define(
  [
    "sap/ui/core/mvc/Controller",
    "ptmwmassaction/model/models",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/Fragment",
    "sap/ui/table/Column",
    "sap/m/Label",
    "sap/m/Text",
    "sap/m/SearchField",
    "sap/m/MessageBox",
    "ptmwmassaction/model/formatter",
  ],
  (
    Controller,
    models,
    Filter,
    FilterOperator,
    JSONModel,
    Fragment,
    UIColumn,
    Label,
    Text,
    SearchField,
    MessageBox,
    Formatter
  ) => {
    "use strict";

    return Controller.extend("ptmwmassaction.controller.EmployeeList", {
      Myformatter: Formatter,
      onInit: function () {
        //this.byId("idSwitch").addStyleClass("wideSwitch");
        var oModel = this.getOwnerComponent().getModel();
        this.getView().setModel(oModel);
        this.byId("btnStandby").setEnabled(false);
        this.byId("btnSubstitution").setEnabled(false);
        this.byId("btnOvertime").setEnabled(false);
        this.byId("btnUnSchOvertime").setEnabled(false);
        this.byId("btnAbsenceAttendance").setEnabled(false);
        this.byId("btnTimeEval").setEnabled(false);
        this.byId("employeeTable").addStyleClass("customTableTitleColor");
        this.getView().setModel(
          new JSONModel({
            selectedKeys: [],
          }),
          "selection"
        );

        if (sap.ushell && sap.ushell.Container) {
          let oUserModel = new JSONModel(),
            sUserId = sap.ushell.Container.getUser().getId();
            //sUserId =  "MHASAN";//"DYENUMULA_C"; //"JBIERMAN";//
          console.log("Logged-in User-ID:", sUserId);

          var oModel = this.getOwnerComponent().getModel();
          var sPath = "/GetUserActionsSet('" + sUserId + "')";

          oModel.read(sPath, {
            success: function (oData, response) {
              // Handle successful response
              let oSuperUserModel = new JSONModel();
              
              if (oData.MaintenanceFlag && oData.ApprovalFlag) {
                oSuperUserModel.setData({"IsSuperUser":true});
              }else{
                oSuperUserModel.setData({"IsSuperUser":false});
              }
              this.getOwnerComponent().setModel(oSuperUserModel, "SuperUserModel");

              if (!oData.MaintenanceFlag) {
                MessageBox.error(
                  "You are not authorized to access Mass Maintenance."
                );
                return;
              } else {
                sap.m.MessageToast.show(
                  "Employees data has been loaded successfully"
                );
                console.log(oData); // The entity data
                if (this.byId("empIdFilter").getValue() === "") {
                  let oTable = this.byId("employeeTable"),
                    oBinding = oTable.getBinding("items"),
                    oFilter = new Filter("Pernr", FilterOperator.EQ, sUserId);
                  oBinding.filter([oFilter]);
                }
                let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
                oRouter
                  .getRoute("TargetEmployeeList")
                  .attachPatternMatched(this.onRouteMatched, this);

                var oTable = this.byId("employeeTable");
                oTable.attachUpdateFinished(function (oEvent) {
                  const iCount = oEvent.getParameter("total");
                  oTable
                    .getHeaderToolbar()
                    .getContent()[1]
                    .setText(`Employees (${iCount})`);
                });
              }
            }.bind(this),
            error: function (oError) {
              // Handle error
              sap.m.MessageBox.error(
                "Error loading user data: " + oError.message
              );
            },
          });
        } else {
          console.log("Not running in Fiori Launchpad Context.");
        }
      },
      onSelectAllCheckBoxSelect: function (oEvent) {
        let oTable = this.byId("employeeTable"),
          aSelectedItems = oTable.getSelectedItems(),
          oBtnStandby = this.byId("btnStandby"),
          oBtnSubstitution = this.byId("btnSubstitution"),
          oBtnPlannedOT = this.byId("btnOvertime"),
          oBtnUnSchOvertime = this.byId("btnUnSchOvertime"),
          oBtnAbsAtten = this.byId("btnAbsenceAttendance"),
          oBtnTimeEval = this.byId("btnTimeEval");

        var selectAll = oEvent.getSource().getSelected();
        if (selectAll) {
          var aItems = oTable.getItems();
          aItems.forEach(function (oItem, index) {
            const oCtx = oItem.getBindingContext();
            if (oCtx && oCtx.getProperty("LockFlag")) {
              oItem.setSelected(false);
            } else if (
              oCtx &&
              !oCtx.getProperty("LockFlag") &&
              oItem.getVisible()
            ) {
              oItem.setSelected(true);
              aSelectedItems.length = 1;
            }
          });
        } else {
          var aItems = oTable.getItems();
          aItems.forEach(function (oItem, index) {
            oItem.setSelected(false);
          });
          aSelectedItems.length = 0;
        }

        //  if (selectAll) {
        //   let aAllItems = oTable.getItems();
        //   aAllItems.forEach(function (oRow, i) {
        //     // console.log(oRow);
        //     if (!oRow.getVisible()) {
        //       oRow.setSelected(false);
        //     }
        //   });
        // }

        // Enable the button if at least one row is selected
        oBtnStandby.setEnabled(aSelectedItems.length > 0);
        oBtnSubstitution.setEnabled(aSelectedItems.length > 0);
        oBtnPlannedOT.setEnabled(aSelectedItems.length > 0);
        oBtnUnSchOvertime.setEnabled(aSelectedItems.length > 0);
        oBtnAbsAtten.setEnabled(aSelectedItems.length > 0);
        oBtnTimeEval.setEnabled(aSelectedItems.length > 0);
      },
      /**
       * @override
       * @returns {void|undefined}
       */
      onAfterRendering: function () {
        var oTable = this.byId("employeeTable");
        oTable._getSelectAllCheckbox().setVisible(false);
        //   oTable.attachSelectionChange(this.onSelectionChange, this);
      },

      onValueHelpRequest: function (oEvent) {
        this.getView().setBusy(true);
        var that = this,
          filterId = oEvent.getSource().getName();
        this._filterId = filterId;
        this._filterSource = oEvent.getSource();
        this._oBasicSearchField = new SearchField();
        this.loadFragment({
          name: "ptmwmassaction.view.ValuehelpDialog",
        }).then(
          function (oDialog) {
            this._oVHD = oDialog;
            var oColumnProductCode, oColumnProductName;
            var oFilterBar = oDialog.getFilterBar();
            this.getView().addDependent(oDialog);
            // Set key fields for filtering in the Define Conditions Tab
            oDialog.setRangeKeyFields([
              {
                label: "Key",
                key: "Key",
                type: "string",
              },
            ]);

            // Set Basic Search for FilterBar
            oFilterBar.setFilterBarExpanded(false);
            oFilterBar.setBasicSearch(this._oBasicSearchField);

            // Trigger filter bar search when the basic search is fired
            this._oBasicSearchField.attachSearch(function () {
              oFilterBar.search();
            });

            oDialog.getTableAsync().then(
              function (oTable) {
                oTable.setModel(this.oProductsModel);

                // For Desktop and tabled the default table is sap.ui.table.Table
                if (oTable.bindRows) {
                  // Bind rows to the ODataModel and add columns
                  oTable.bindAggregation("rows", {
                    path: "/ValueHelpSet",
                    filters: [new Filter("VH", FilterOperator.EQ, filterId)],
                    events: {
                      dataReceived: function () {
                        oDialog.update();
                        that.getView().setBusy(false);
                      },
                    },
                  });
                  oColumnProductCode = new UIColumn({
                    label: new Label({ text: "Key" }),
                    template: new Text({ wrapping: false, text: "{Key}" }),
                  });
                  oColumnProductCode.data({
                    fieldName: "Key",
                  });
                  oColumnProductName = new UIColumn({
                    label: new Label({ text: "Description" }),
                    template: new Text({
                      wrapping: false,
                      text: "{Description}",
                    }),
                  });
                  oColumnProductName.data({
                    fieldName: "Description",
                  });
                  oTable.destroyColumns();
                  oTable.addColumn(oColumnProductCode);
                  oTable.addColumn(oColumnProductName);
                }

                // For Mobile the default table is sap.m.Table
                if (oTable.bindItems) {
                  // Bind items to the ODataModel and add columns
                  oTable.bindAggregation("items", {
                    path: "/ValueHelpSet",
                    filters: [new Filter("VH", FilterOperator.EQ, filterId)],
                    template: new ColumnListItem({
                      cells: [
                        new Label({ text: "{Key}" }),
                        new Label({ text: "{Description}" }),
                      ],
                    }),
                    events: {
                      dataReceived: function () {
                        oDialog.update();
                        that.getView().setBusy(false);
                      },
                    },
                  });
                  oTable.addColumn(
                    new MColumn({ header: new Label({ text: "Key" }) })
                  );
                  oTable.addColumn(
                    new MColumn({ header: new Label({ text: "Description" }) })
                  );
                }
                oDialog.update();
              }.bind(this)
            );

            //oDialog.setTokens(this._oMultiInput.getTokens());
            oDialog.open();
          }.bind(this)
        );
      },
      onVHFilterBarSearch: function (oEvent) {
        var sSearchQuery = this._oBasicSearchField.getValue(),
          aSelectionSet = oEvent.getParameter("selectionSet");
        var that = this;

        var aFilters = [];
        aFilters.push(
          new Filter({
            path: "VH",
            operator: FilterOperator.EQ,
            value1: that._filterId,
          })
        );

        if (sSearchQuery) {
          aFilters.push(
            new Filter({
              path: "Description",
              operator: FilterOperator.EQ,
              value1: sSearchQuery,
            })
          );
          aFilters.push(
            new Filter({
              path: "Key",
              operator: FilterOperator.EQ,
              value1: sSearchQuery,
            })
          );
        }

        this._filterTable(aFilters);
      },
      _filterTable: function (aFilters) {
        var oVHD = this._oVHD;
        var that = this;
        var sSearchQuery = this._oBasicSearchField.getValue();
        var oColumnProductCode, oColumnProductName;

        oVHD.getTableAsync().then(function (oTable) {
          if (oTable.bindRows) {
            oTable.bindAggregation("rows", {
              path: "/ValueHelpSet",
              filters: aFilters,
              events: {
                dataReceived: function () {
                  oVHD.update();
                },
              },
            });
            oColumnProductCode = new UIColumn({
              label: new Label({ text: "Key" }),
              template: new Text({ wrapping: false, text: "{Key}" }),
            });
            oColumnProductCode.data({
              fieldName: "Key",
            });
            oColumnProductName = new UIColumn({
              label: new Label({ text: "Description" }),
              template: new Text({ wrapping: false, text: "{Description}" }),
            });
            oColumnProductName.data({
              fieldName: "Description",
            });
            oTable.destroyColumns();
            oTable.addColumn(oColumnProductCode);
            oTable.addColumn(oColumnProductName);
          }
          if (oTable.bindItems) {
            oTable.bindAggregation("items", {
              path: "/ValueHelpSet",
              filters: [
                new Filter("VH", FilterOperator.EQ, filterId),
                new Filter("Key", FilterOperator.EQ, sSearchQuery),
                new Filter("Description", FilterOperator.EQ, sSearchQuery),
              ],
              template: new ColumnListItem({
                cells: [
                  new Label({ text: "{Key}" }),
                  new Label({ text: "{Description}" }),
                ],
              }),
              events: {
                dataReceived: function () {
                  oVHD.update();
                },
              },
            });
            oTable.addColumn(
              new MColumn({ header: new Label({ text: "Key" }) })
            );
            oTable.addColumn(
              new MColumn({ header: new Label({ text: "Description" }) })
            );
          }

          // This method must be called after binding update of the table.
          oVHD.update();
        });
      },
      onValueHelpOkPress: function (oEvent) {
        var aTokens = oEvent.getParameter("tokens");
        var aTokensKey = aTokens.map(function (oToken) {
          return oToken.getProperty("key");
        });
        this._filterSource.setValue(aTokensKey.join(","));
        this._oVHD.close();
      },

      onValueHelpCancelPress: function () {
        this._oVHD.close();
      },

      onValueHelpAfterClose: function () {
        this._oVHD.destroy();
      },
      onValueHelpRequest1: function (oEvent) {
        var oView = this.getView();
        var oModel = this.getView().getModel();
        var filterId = oEvent.getSource().getName();
        this._filterId = filterId;
        this.getView().setBusy(true);

        // Get current value if any
        var sCurrentValue = oEvent.getSource().getValue();
        var aCurrentKeys = sCurrentValue ? sCurrentValue.split(",") : [];
        this._valueHelpInput = oEvent.getSource();
        var that = this;

        // Update selection model
        this.getView()
          .getModel("selection")
          .setProperty("/selectedKeys", aCurrentKeys);

        // Create dialog lazily
        if (!this._pValueHelpDialog) {
          Fragment.load({
            id: oView.getId(),
            name: "ptmwmassaction.view.ValuehelpDialog",
            controller: this,
          }).then(
            function (oDialog) {
              this._pValueHelpDialog = oDialog;

              oView.addDependent(oDialog);

              // var oFilter = new Filter({
              //   filters: [new Filter("VH", FilterOperator.EQ, filterId)],
              // });
              // var oBinding = oDialog.getBinding("items");
              // oBinding.filter([oFilter]);

              oModel.read("/ValueHelpSet", {
                urlParameters: ["$top=10"],
                filters: [new Filter("VH", FilterOperator.EQ, filterId)],
                success: function (oData) {
                  console.log(oData);
                  let oVHModel = new JSONModel();
                  oVHModel.setSizeLimit(10000);
                  oVHModel.setData({ items: oData.results });
                  that.getView().setModel(oVHModel, "VHModel");
                  oDialog.open();
                  that.getView().setBusy(false);
                },
                error: function (oError) {
                  console.log(oError);
                  that.getView().setBusy(false);
                },
              });

              // Open dialog
            }.bind(this)
          );
        }
      },

      onValueHelpSearch: function (oEvent) {
        var sValue = oEvent.getParameter("value");
        this.getView().setBusy(true);

        var aFiltersVH = [];
        aFiltersVH.push(new Filter("Key", FilterOperator.EQ, sValue));
        aFiltersVH.push(new Filter("VH", FilterOperator.EQ, this._filterId));
        aFiltersVH.push(new Filter("Description", FilterOperator.EQ, sValue));
        var oModel = this.getView().getModel();
        var that = this;

        oModel.read("/ValueHelpSet", {
          urlParameters: ["$top=10"],
          filters: aFiltersVH,
          success: function (oData) {
            console.log(oData);
            let oVHModel = new JSONModel();
            oVHModel.setSizeLimit(10000);
            oVHModel.setData({ items: oData.results });
            that.getView().setModel(oVHModel, "VHModel");
            that.getView().setBusy(false);
          },
          error: function (oError) {
            console.log(oError);
            that.getView().setBusy(false);
          },
        });
      },

      onValueHelpConfirm: function (oEvent) {
        var aSelectedItems = oEvent.getParameter("selectedItems");
        var oSelectionModel = this.getView().getModel("selection");
        var aSelectedKeys = aSelectedItems.map(function (oSelectedItem) {
          return oSelectedItem.getCells()[0].getText();
        });

        if (this._valueHelpInput) {
          // Set comma-separated list of selected keys
          this._valueHelpInput.setValue(aSelectedKeys.join(","));
        }

        this.onValueHelpClose();
      },

      onValueHelpClose: function () {
        if (this._pValueHelpDialog) {
          this._pValueHelpDialog.destroy();
          this._pValueHelpDialog = null;
        }
        // this._pValueHelpDialog.then(function(oDialog) {
        //     oDialog.close();
        //     oDialog.getBinding("items").filter([]);
        // });
        this._valueHelpInput = null;
      },
      onVHSelectionChange: function (oEvent) {
        var VHTableID = oEvent.getParameter("id");
        var VHTable = this.getView().byId(VHTableID);
        var aSelectedKeys = [];
        VHTable.getSelectedItems().forEach(function (item) {
          aSelectedKeys.push(item.getCells()[0].getText());
        });
        console.log(aSelectedKeys);
      },
      onRouteMatched: function (oEvent) {
        var that = this;
        this.getView().setBusy(false);

        if (
          this.byId("empIdFilter").getValue() === "" &&
          this.byId("orgFilter").getValue() === "" &&
          this.byId("paFilter").getValue() === "" &&
          this.byId("payareaFilter").getValue() === "" &&
          this.byId("empgroupFilter").getValue() === "" &&
          this.byId("jobFilter").getValue() === "" &&
          this.byId("psubFilter").getValue() === ""
        ) {
          var oTable = this.byId("employeeTable");
          oTable.attachUpdateFinished(function (oEvent) {
            const iCount = oEvent.getParameter("total");
            oTable
              .getHeaderToolbar()
              .getContent()[1]
              .setText(`Employees (${iCount})`);
          });
        } else {
          that.onFilterSearch(oEvent);
        }
      },

      /**
       * @override
       * @returns {void|undefined}
       */

      onSelectionChange: function (oEvent) {
        let oTable = this.byId("employeeTable"),
          aSelectedItems = oTable.getSelectedItems(),
          oBtnStandby = this.byId("btnStandby"),
          oBtnSubstitution = this.byId("btnSubstitution"),
          oBtnPlannedOT = this.byId("btnOvertime"),
          oBtnUnSchOvertime = this.byId("btnUnSchOvertime"),
          oBtnAbsAtten = this.byId("btnAbsenceAttendance"),
          oBtnTimeEval = this.byId("btnTimeEval");

        var selectAll = oEvent.getParameter("selectAll"),
          oItem = oEvent.getParameter("listItem"),
          aItems = oTable.getItems();

        // if (this.byId("payareaFilter").getValue()) {
        //   aItems.forEach(function (oItem, index) {
        //     if (oItem.getSelected())
        //       oItem.setSelected(false);
        //     else
        //       oItem.setSelected(true);
        //   });
        // }

        // if (selectAll && oEvent.getParameters().listItems.length ===  oTable.getVisibleItems().length ) {
        //   aItems.forEach(function (oItem, index) {
        //         const oCtx = oItem.getBindingContext();
        //         if (oCtx && oCtx.getProperty("LockFlag")) {
        //               oItem.setSelected(false);
        //              // oEvent.getParameters().listItems[index].setSelected(false);
        //         }
        //     });
        // } else if(selectAll && oEvent.getParameters().listItems.length !==  oTable.getVisibleItems().length ){  //&& oTable.getVisibleItems().length > 0){
        //       aItems.forEach(function (oItem, index) {
        //         const oCtx = oItem.getBindingContext();
        //         //if (oCtx && !oCtx.getProperty("LockFlag")) {
        //               oItem.setSelected(false);
        //              // oEvent.getParameters().listItems[index].setSelected(false);
        //        // }
        //     });
        //    aSelectedItems.length = 0;
        // }
        //   else  {
        if (oItem) {
          var oContext = oItem.getBindingContext();
          if (oContext.getProperty("LockFlag")) {
            // prevent selection
            oItem.setSelected(false);
            sap.m.MessageToast.show("Payroll has been locked");
            return;
          }
        }

        //  if (selectAll) {
        //   let aAllItems = oTable.getItems();
        //   aAllItems.forEach(function (oRow, i) {
        //     // console.log(oRow);
        //     if (!oRow.getVisible()) {
        //       oRow.setSelected(false);
        //     }
        //   });
        // }

        // Enable the button if at least one row is selected
        oBtnStandby.setEnabled(aSelectedItems.length > 0);
        oBtnSubstitution.setEnabled(aSelectedItems.length > 0);
        oBtnPlannedOT.setEnabled(aSelectedItems.length > 0);
        oBtnUnSchOvertime.setEnabled(aSelectedItems.length > 0);
        oBtnAbsAtten.setEnabled(aSelectedItems.length > 0);
        oBtnTimeEval.setEnabled(aSelectedItems.length > 0);
      },

      checkStatusPayrollLocked: function () {
        let oTable = this.byId("employeeTable"),
          aSelectedItems = oTable.getSelectedItems(),
          bLockFlag = false;

        for (var i = 0; i < aSelectedItems.length; i++) {
          if (aSelectedItems[i].getBindingContext().getProperty("LockFlag")) {
            sap.m.MessageToast.show(
              "The selected list contains employees with payroll locked status."
            );
            bLockFlag = true;
            return bLockFlag;
          }
        }
      },
      onPressStandby: function (oEvent) {
        if (!this.checkStatusPayrollLocked()) {
          this.getSelectedData();
          let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
          oRouter.navTo("TargetStandby");
        }
      },
      onPressSubstitution: function (oEvent) {
        if (!this.checkStatusPayrollLocked()) {
          this.getSelectedData();
          let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
          oRouter.navTo("TargetSubstitution");
        }
      },
      onPressPlannedOT: function (oEvent) {
        if (!this.checkStatusPayrollLocked()) {
          this.getSelectedData();
          let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
          oRouter.navTo("TargetPlannedOT");
        }
      },
      onPressUnschOT: function (oEvent) {
        if (!this.checkStatusPayrollLocked()) {
          this.getSelectedData();
          let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
          oRouter.navTo("TargetUnschOT");
        }
      },
      onPressOk: function (oEvent) {
        this.getSelectedData();
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        var oIndex = this._pDialog.getContent()[1].getSelectedIndex();
        if (oIndex === 0) {
          var aSelectedRows = this.byId("employeeTable")
            .getSelectedContexts()
            .map((ctx) => ctx.getObject());
          var oSelModel = new sap.ui.model.json.JSONModel(aSelectedRows);
          sap.ui.getCore().setModel(oSelModel, "SelectedEmployeeModel"); // or this.getOwnerComponent().setModel(...)
          oRouter.navTo("TargetAutoAWOP");
        } else {
          oRouter.navTo("TargetAutoShortTime");
        }
        this._pDialog.close();
      },

      onPressAbsAtten: function (oEvent) {
        this.getSelectedData();
        var that = this;
        if (!this._pDialog) {
          Fragment.load({
            name: "ptmwmassaction.view.AbsAtten", // Without .fragment.xml
            controller: that,
          }).then(
            function (oDialog) {
              that._pDialog = oDialog;
              that.getView().addDependent(oDialog); // Optional but recommended for lifecycle
              oDialog.open();
              that._pDialog.getContent()[1].setSelectedIndex(-1);
            }.bind(this)
          );
        } else {
          this._pDialog.open();
          this._pDialog.getContent()[1].setSelectedIndex(-1);
        }
      },
      onPressTimeEval: function (oEvent) {
        this.getSelectedData();
        let empData = this.getOwnerComponent().getModel("EmpModel").getData();
        if (empData.length > 5) {
          sap.m.MessageBox.error("Please select only upto 5 employees.");
          return;
        }
        let EmployeeNo = empData.map((itm) => itm.Pernr).join(",");

        var oCrossAppNavigator = sap.ushell.Container.getService(
          "CrossApplicationNavigation"
        );

        // generates a hash for the Fiori Launchpad to follow
        var hash =
          (oCrossAppNavigator &&
            oCrossAppNavigator.hrefForExternal({
              target: {
                semanticObject: "ZPT60_UI",
                action: "manage",
              },
              params: {
                p_pernr: [EmployeeNo],
              },
            })) ||
          "";

        // navigates to the new hash
        oCrossAppNavigator.toExternal({
          target: {
            shellHash: hash,
          },
        });
      },
      getSelectedData: function () {
        let oTable = this.byId("employeeTable"),
          aSelectedContexts = oTable.getSelectedContexts(),
          aSelectedData = [];

        aSelectedContexts.forEach(function (oContext) {
          let oRowData = oContext.getObject(); // gets the full data object
          aSelectedData.push(oRowData);
        });
        let oEmpModel = new JSONModel();
        oEmpModel.setSizeLimit(25000);
        oEmpModel.setData(aSelectedData);
        this.getOwnerComponent().setModel(oEmpModel, "EmpModel");
      },
      onFilterSearch: function (oEvent) {
        this.onSelectionChange(oEvent);
        let oTable = this.byId("employeeTable");
        oTable.removeSelections();
        let aItems = oTable.getItems(),
          oFilterBar = this.getView().byId("filterBar"),
          aTableFilters = oFilterBar.getFilterGroupItems(),
          that = this,
          filterUsed = false,
          itemCount = 0;

        aItems.forEach(function (oRowItem) {
          let isEmpIdFilterVisible = true;
          let isEmpNameFilterVisible = true;
          let isOrgUnitFilterVisible = true;
          let ispaFilterVisible = true;
          let ispayareaFilterVisible = true;
          let isempGrpFilterVisible = true;
          let isjobFilterVisible = true;
          let ispsubAreaFilterVisible = true;
          let islockedEmpFilterVisible = true;

          let aFilterControlValue = aTableFilters[0]
            .getControl()
            .getValue()
            .trim()
            .split(",");
          for (var i = 0; i < aFilterControlValue.length; i++) {
            let oFilterControlValue = aFilterControlValue[i];
            if (oFilterControlValue) {
              if (
                oRowItem.getCells()[0].getText().indexOf(oFilterControlValue) ==
                -1
              ) {
                isEmpIdFilterVisible = false;
              } else {
                isEmpIdFilterVisible = true;
                break;
              }
            }
          }

          let aFilterControlValue1 = aTableFilters[1]
            .getControl()
            .getValue()
            .trim()
            .split(",");
          for (var i = 0; i < aFilterControlValue1.length; i++) {
            let oFilterControlValue1 = aFilterControlValue1[i];
            if (oFilterControlValue1) {
              if (
                oRowItem
                  .getCells()[1]
                  .getText()
                  .indexOf(oFilterControlValue1) == -1
              ) {
                isEmpNameFilterVisible = false;
              } else {
                isEmpNameFilterVisible = true;
                break;
              }
            }
          }

          let aFilterControlValue2 = aTableFilters[2]
            .getControl()
            .getValue()
            .trim()
            .split(",");
          for (var i = 0; i < aFilterControlValue2.length; i++) {
            let oFilterControlValue2 = aFilterControlValue2[i];
            if (oFilterControlValue2) {
              if (
                oRowItem
                  .getCells()[2]
                  .getText()
                  .indexOf(oFilterControlValue2) == -1
              ) {
                isOrgUnitFilterVisible = false;
              } else {
                isOrgUnitFilterVisible = true;
                break;
              }
            }
          }

          let aFilterControlValue3 = aTableFilters[3]
            .getControl()
            .getValue()
            .trim()
            .split(",");
          for (var i = 0; i < aFilterControlValue3.length; i++) {
            let oFilterControlValue3 = aFilterControlValue3[i];
            if (oFilterControlValue3) {
              if (
                oRowItem
                  .getCells()[5]
                  .getText()
                  .indexOf(oFilterControlValue3) == -1
              ) {
                ispaFilterVisible = false;
              } else {
                ispaFilterVisible = true;
                break;
              }
            }
          }

          let aFilterControlValue4 = aTableFilters[4]
            .getControl()
            .getValue()
            .trim()
            .split(",");
          for (var i = 0; i < aFilterControlValue4.length; i++) {
            let oFilterControlValue4 = aFilterControlValue4[i];
            if (oFilterControlValue4) {
              if (
                oRowItem
                  .getCells()[6]
                  .getText()
                  .indexOf(oFilterControlValue4) == -1
              ) {
                ispayareaFilterVisible = false;
              } else {
                ispayareaFilterVisible = true;
                break;
              }
            }
          }

          let aFilterControlValue5 = aTableFilters[5]
            .getControl()
            .getValue()
            .trim()
            .split(",");
          for (var i = 0; i < aFilterControlValue5.length; i++) {
            let oFilterControlValue5 = aFilterControlValue5[i];
            if (oFilterControlValue5) {
              if (
                oRowItem
                  .getCells()[7]
                  .getText()
                  .indexOf(oFilterControlValue5) == -1
              ) {
                isempGrpFilterVisible = false;
              } else {
                isempGrpFilterVisible = true;
                break;
              }
            }
          }

          let aFilterControlValue6 = aTableFilters[6]
            .getControl()
            .getValue()
            .trim()
            .split(",");
          for (var i = 0; i < aFilterControlValue6.length; i++) {
            let oFilterControlValue6 = aFilterControlValue6[i];
            if (oFilterControlValue6) {
              if (
                oRowItem
                  .getCells()[8]
                  .getText()
                  .indexOf(oFilterControlValue6) == -1
              ) {
                isjobFilterVisible = false;
              } else {
                isjobFilterVisible = true;
                break;
              }
            }
          }

          let aFilterControlValue7 = aTableFilters[7]
            .getControl()
            .getValue()
            .trim()
            .split(",");
          for (var i = 0; i < aFilterControlValue7.length; i++) {
            let oFilterControlValue7 = aFilterControlValue7[i];
            if (oFilterControlValue7) {
              if (
                oRowItem
                  .getCells()[9]
                  .getText()
                  .indexOf(oFilterControlValue7) == -1
              ) {
                ispsubAreaFilterVisible = false;
              } else {
                ispsubAreaFilterVisible = true;
                break;
              }
            }
          }

          let oFilterControlValue8 = aTableFilters[8].getControl().getState();
          //.getSelected();

          if (oFilterControlValue8) {
            if (
              oRowItem.getCells()[10].getText().indexOf("Payroll Locked") == -1
            ) {
              islockedEmpFilterVisible = true;
            } else {
              islockedEmpFilterVisible = false;
            }
          }

          let isVisible =
            isEmpIdFilterVisible &&
            isEmpNameFilterVisible &&
            isOrgUnitFilterVisible &&
            ispaFilterVisible &&
            ispayareaFilterVisible &&
            isempGrpFilterVisible &&
            isjobFilterVisible &&
            ispsubAreaFilterVisible &&
            islockedEmpFilterVisible;

          oRowItem.setVisible(isVisible);
        });

        itemCount = 0;

        aItems.forEach(function (oItem) {
          if (oItem.getVisible()) {
            itemCount++;
          }
        });

        oTable
          .getHeaderToolbar()
          .getContent()[1]
          .setText(`Employees (${itemCount})`);

        this.byId("cbEmployees").setSelected(false);
        this.byId("btnStandby").setEnabled(false);
        this.byId("btnSubstitution").setEnabled(false);
        this.byId("btnOvertime").setEnabled(false);
        this.byId("btnUnSchOvertime").setEnabled(false);
        this.byId("btnAbsenceAttendance").setEnabled(false);
        this.byId("btnTimeEval").setEnabled(false);
      },
      onCloseDialog: function (oEvent) {
        this._pDialog.close();
      },
    });
  }
);
